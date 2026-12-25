import { AVATAR_DECORATIONS } from '../lib/constants';
import { SmartImage } from './SmartImage';

interface AvatarFrameProps {
  src?: string;
  name: string;
  decorationId?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-7 h-7 text-[11px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-12 h-12 text-sm',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-24 h-24 text-2xl',
};

export function AvatarFrame({
  src,
  name,
  decorationId = 'none',
  size = 'md',
  className = '',
}: AvatarFrameProps) {
  const deco = AVATAR_DECORATIONS.find((d) => d.id === decorationId);
  const hasSvg = Boolean(deco && deco.svg);

  return (
    <div className={`relative inline-flex items-center justify-center shrink-0 ${SIZE_MAP[size]} ${className}`}>
      <SmartImage
        src={src}
        alt={name}
        fallbackLabel={name}
        variant="avatar"
        className="w-full h-full rounded-full object-cover ring-2 ring-white/80 dark:ring-slate-800"
      />
      {hasSvg && deco && (
        <div
          className="pointer-events-none absolute -inset-[18%] z-10"
          // Safe: SVG strings come exclusively from static trusted constants in AVATAR_DECORATIONS
          dangerouslySetInnerHTML={{ __html: deco.svg }}
        />
      )}
    </div>
  );
}
