import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Languages } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { SITE_LANGS, type SiteLang } from '../lib/i18n';

interface LanguageSwitcherProps {
  /** 'dropdown' fits compactly in TopNav; 'pills' shows all 3 languages side-by-side. */
  variant?: 'dropdown' | 'pills';
  className?: string;
}

export function LanguageSwitcher({ variant = 'dropdown', className = '' }: LanguageSwitcherProps) {
  const { siteLang, setSiteLang } = useApp();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  if (variant === 'pills') {
    return (
      <div
        role="group"
        aria-label="Language selector"
        className={`inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 p-0.5 gap-0.5 ${className}`}
      >
        <Languages className="w-3.5 h-3.5 text-slate-400 mx-1.5 shrink-0" />
        {SITE_LANGS.map((opt) => {
          const active = siteLang === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              id={`langBtn_${opt.id}`}
              aria-pressed={active}
              title={opt.label}
              onClick={() => setSiteLang(opt.id as SiteLang)}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {opt.native}
            </button>
          );
        })}
      </div>
    );
  }

  const current = SITE_LANGS.find((l) => l.id === siteLang) || SITE_LANGS[0];

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        id="navLangDropdownBtn"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Language: ไทย / English / 日本語"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <Languages className="w-3.5 h-3.5" />
        <span>{current.short}</span>
        <ChevronDown className={`w-3 h-3 opacity-70 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-1.5 w-36 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] shadow-xl p-1 z-50"
        >
          {SITE_LANGS.map((opt) => {
            const active = siteLang === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setSiteLang(opt.id);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span>{opt.native}</span>
                <span className="inline-flex items-center gap-1 text-[10px] opacity-75">
                  {opt.short}
                  {active && <Check className="w-3 h-3" />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
