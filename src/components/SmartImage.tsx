import { useEffect, useState } from 'react';
import { Gamepad2, Sparkles, User } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { pickLang } from '../lib/i18n';
import { isDiscordCdnUrlExpired, sanitizeSafeImageSrc } from '../lib/rules';

interface SmartImageProps {
  src?: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  variant?: 'game' | 'avatar' | 'banner' | 'qr';
}

const GRADIENTS = [
  'from-emerald-600 via-teal-600 to-cyan-700',
  'from-indigo-600 via-violet-600 to-purple-700',
  'from-sky-600 via-blue-600 to-indigo-700',
  'from-rose-600 via-pink-600 to-orange-600',
  'from-amber-500 via-orange-600 to-rose-600',
];

function pickGradient(text: string): string {
  let h = 0;
  for (let i = 0; i < text.length; i++) {
    h = (h * 31 + text.charCodeAt(i)) | 0;
  }
  return GRADIENTS[Math.abs(h) % GRADIENTS.length];
}

export function SmartImage({
  src,
  fallbackSrc,
  alt,
  className = '',
  fallbackLabel,
  variant = 'game',
}: SmartImageProps) {
  const { siteLang } = useApp();
  const safePrimary = sanitizeSafeImageSrc(src);
  const safeFallback = sanitizeSafeImageSrc(fallbackSrc);
  const primaryUsable = safePrimary && !isDiscordCdnUrlExpired(safePrimary) ? safePrimary : '';
  const initialStage: 'primary' | 'fallback' | 'empty' = primaryUsable
    ? 'primary'
    : safeFallback
      ? 'fallback'
      : 'empty';

  const [stage, setStage] = useState<'primary' | 'fallback' | 'empty'>(initialStage);

  useEffect(() => {
    setStage(initialStage);
  }, [initialStage]);

  const activeSrc =
    stage === 'primary' ? primaryUsable : stage === 'fallback' ? safeFallback : '';

  if (activeSrc) {
    return (
      <img
        src={activeSrc}
        alt={alt}
        draggable={false}
        onContextMenu={(e) => e.preventDefault()}
        referrerPolicy="no-referrer"
        onError={() => {
          if (stage === 'primary' && safeFallback && safeFallback !== primaryUsable) {
            setStage('fallback');
          } else {
            setStage('empty');
          }
        }}
        className={`select-none ${className}`}
      />
    );
  }

  const label = (fallbackLabel || alt || 'BGT').replace(/^\[.*?\]\s*/, '').trim();
  const grad = pickGradient(label);

  if (variant === 'avatar') {
    const initial = (label[0] || 'B').toUpperCase();
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br ${grad} text-white font-display font-bold select-none ${className}`}
        aria-label={alt}
      >
        {label.length > 0 ? initial : <User className="w-1/2 h-1/2 opacity-90" />}
      </div>
    );
  }

  if (variant === 'banner') {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br ${grad} ${className}`}
        aria-label={alt}
      >
        <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_25%_25%,white_0%,transparent_50%)]" />
      </div>
    );
  }

  if (variant === 'qr') {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white text-slate-800 p-4 text-center ${className}`}
        aria-label={alt}
      >
        <div className="w-28 h-28 rounded-xl border-2 border-dashed border-slate-300 flex flex-col items-center justify-center bg-slate-50">
          <Sparkles className="w-7 h-7 text-sky-600 mb-1" />
          <span className="text-[11px] font-semibold text-slate-600">PromptPay QR</span>
          <span className="text-[10px] text-slate-400">images/qr.png</span>
        </div>
        <span className="text-xs font-medium text-slate-600">
          {pickLang(siteLang, {
            th: 'วางไฟล์ images/qr.png เพื่อแสดงคิวอาร์โค้ด',
            en: 'Place images/qr.png to display the QR code',
            ja: 'QRコードを表示するには images/qr.png を配置してください',
            ko: 'QR 코드를 표시하려면 images/qr.png 파일을 배치하세요',
            zh: '请放置 images/qr.png 以显示二维码',
          })}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col items-center justify-center p-3 text-center bg-gradient-to-br ${grad} text-white overflow-hidden select-none ${className}`}
      aria-label={alt}
    >
      <div className="absolute -top-6 -right-6 w-20 h-20 rounded-full bg-white/15 blur-xl" />
      <Gamepad2 className="w-6 h-6 opacity-90 mb-1.5 drop-shadow" />
      <span className="font-display font-semibold text-xs leading-snug line-clamp-2 drop-shadow-sm">
        {label}
      </span>
    </div>
  );
}
