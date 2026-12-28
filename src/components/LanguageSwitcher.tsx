import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { SITE_LANGS, type SiteLang } from '../lib/i18n';

interface LanguageSwitcherProps {
  /** 'dropdown' fits compactly in TopNav; 'pills' shows all languages side-by-side. */
  variant?: 'dropdown' | 'pills';
  className?: string;
}

/**
 * Crisp inline SVG country flags so flags render accurately on Windows, macOS,
 * Linux, Android, and iOS (unlike regional indicator emoji which fall back to "TH"/"KR").
 */
export function CountryFlag({ lang, className = 'w-4 h-3 rounded-[2px] shrink-0 shadow-[0_0_0_0.5px_rgba(15,23,42,0.18)]' }: { lang: SiteLang; className?: string }) {
  if (lang === 'th') {
    return (
      <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
        <rect width="24" height="16" fill="#A51931" />
        <rect y="2.67" width="24" height="10.67" fill="#F4F5F8" />
        <rect y="5.33" width="24" height="5.33" fill="#2D2A4A" />
      </svg>
    );
  }
  if (lang === 'en') {
    return (
      <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
        <rect width="24" height="16" fill="#FFFFFF" />
        <rect y="0" width="24" height="1.23" fill="#B22234" />
        <rect y="2.46" width="24" height="1.23" fill="#B22234" />
        <rect y="4.92" width="24" height="1.23" fill="#B22234" />
        <rect y="7.38" width="24" height="1.23" fill="#B22234" />
        <rect y="9.84" width="24" height="1.23" fill="#B22234" />
        <rect y="12.30" width="24" height="1.23" fill="#B22234" />
        <rect y="14.77" width="24" height="1.23" fill="#B22234" />
        <rect width="10.5" height="8.62" fill="#3C3B6E" />
        <g fill="#FFFFFF">
          <circle cx="2" cy="1.8" r="0.55" />
          <circle cx="4.2" cy="1.8" r="0.55" />
          <circle cx="6.4" cy="1.8" r="0.55" />
          <circle cx="8.6" cy="1.8" r="0.55" />
          <circle cx="3.1" cy="3.4" r="0.55" />
          <circle cx="5.3" cy="3.4" r="0.55" />
          <circle cx="7.5" cy="3.4" r="0.55" />
          <circle cx="2" cy="5.0" r="0.55" />
          <circle cx="4.2" cy="5.0" r="0.55" />
          <circle cx="6.4" cy="5.0" r="0.55" />
          <circle cx="8.6" cy="5.0" r="0.55" />
          <circle cx="3.1" cy="6.6" r="0.55" />
          <circle cx="5.3" cy="6.6" r="0.55" />
          <circle cx="7.5" cy="6.6" r="0.55" />
        </g>
      </svg>
    );
  }
  if (lang === 'ja') {
    return (
      <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
        <rect width="24" height="16" fill="#FFFFFF" />
        <circle cx="12" cy="8" r="4.6" fill="#BC002D" />
      </svg>
    );
  }
  if (lang === 'zh') {
    return (
      <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
        <rect width="24" height="16" fill="#DE2910" />
        {/* Large star */}
        <polygon
          points="4.8,2.1 5.45,4.1 7.55,4.1 5.85,5.32 6.5,7.32 4.8,6.1 3.1,7.32 3.75,5.32 2.05,4.1 4.15,4.1"
          fill="#FFDE00"
        />
        {/* Four small stars */}
        <circle cx="9.6" cy="2.1" r="0.72" fill="#FFDE00" />
        <circle cx="11.3" cy="3.8" r="0.72" fill="#FFDE00" />
        <circle cx="11.3" cy="6.1" r="0.72" fill="#FFDE00" />
        <circle cx="9.6" cy="7.9" r="0.72" fill="#FFDE00" />
      </svg>
    );
  }
  // ko — South Korea (Taegeukgi)
  return (
    <svg viewBox="0 0 24 16" className={className} aria-hidden="true">
      <rect width="24" height="16" fill="#FFFFFF" />
      {/* Taegeuk */}
      <g transform="translate(12,8)">
        <circle r="3.6" fill="#CD2E3A" />
        <path d="M -3.6 0 A 3.6 3.6 0 0 0 3.6 0 A 1.8 1.8 0 0 0 0 0 A 1.8 1.8 0 0 1 -3.6 0 Z" fill="#0047A0" />
      </g>
      {/* Top-left trigram (Geon) */}
      <g transform="translate(5.5,3.5) rotate(-34)" fill="#111827">
        <rect x="-2.1" y="-1.1" width="4.2" height="0.55" />
        <rect x="-2.1" y="-0.25" width="4.2" height="0.55" />
        <rect x="-2.1" y="0.6" width="4.2" height="0.55" />
      </g>
      {/* Top-right trigram (Gam) */}
      <g transform="translate(18.5,3.5) rotate(34)" fill="#111827">
        <rect x="-2.1" y="-1.1" width="1.8" height="0.55" />
        <rect x="0.3" y="-1.1" width="1.8" height="0.55" />
        <rect x="-2.1" y="-0.25" width="4.2" height="0.55" />
        <rect x="-2.1" y="0.6" width="1.8" height="0.55" />
        <rect x="0.3" y="0.6" width="1.8" height="0.55" />
      </g>
      {/* Bottom-left trigram (Ri) */}
      <g transform="translate(5.5,12.5) rotate(34)" fill="#111827">
        <rect x="-2.1" y="-1.1" width="4.2" height="0.55" />
        <rect x="-2.1" y="-0.25" width="1.8" height="0.55" />
        <rect x="0.3" y="-0.25" width="1.8" height="0.55" />
        <rect x="-2.1" y="0.6" width="4.2" height="0.55" />
      </g>
      {/* Bottom-right trigram (Gon) */}
      <g transform="translate(18.5,12.5) rotate(-34)" fill="#111827">
        <rect x="-2.1" y="-1.1" width="1.8" height="0.55" />
        <rect x="0.3" y="-1.1" width="1.8" height="0.55" />
        <rect x="-2.1" y="-0.25" width="1.8" height="0.55" />
        <rect x="0.3" y="-0.25" width="1.8" height="0.55" />
        <rect x="-2.1" y="0.6" width="1.8" height="0.55" />
        <rect x="0.3" y="0.6" width="1.8" height="0.55" />
      </g>
    </svg>
  );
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
        className={`inline-flex flex-wrap items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 p-0.5 gap-0.5 ${className}`}
      >
        {SITE_LANGS.map((opt) => {
          const active = siteLang === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              id={`langBtn_${opt.id}`}
              aria-pressed={active}
              title={`${opt.flag} ${opt.label}`}
              onClick={() => setSiteLang(opt.id as SiteLang)}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <CountryFlag lang={opt.id} className="w-3.5 h-[10px] rounded-[2px] shrink-0 shadow-[0_0_0_0.5px_rgba(15,23,42,0.2)]" />
              <span>{opt.native}</span>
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
        title="Language: 🇹🇭 ไทย / 🇺🇸 English / 🇯🇵 日本語 / 🇰🇷 한국어 / 🇨🇳 中文"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <CountryFlag lang={current.id} />
        <span>{current.short}</span>
        <ChevronDown className={`w-3 h-3 opacity-70 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-1.5 w-44 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] shadow-xl p-1 z-50"
        >
          {SITE_LANGS.map((opt) => {
            const active = siteLang === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                title={opt.label}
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
                <span className="inline-flex items-center gap-2 min-w-0">
                  <CountryFlag lang={opt.id} />
                  <span className="truncate">{opt.native}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] opacity-75 shrink-0">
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
