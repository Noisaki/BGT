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

const FAN_RANK_MAP: Record<string, 1 | 2 | 3> = {
  quiz_fan_1: 1,
  quiz_fan_2: 2,
  quiz_fan_3: 3,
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
  const hasImage = Boolean(deco && deco.image);
  const fanRank = FAN_RANK_MAP[decorationId] || null;
  const showParticles = Boolean(fanRank && size !== 'xs');
  const isFoxCyber = decorationId === 'admin_fox_cyber';

  return (
    <div className={`relative inline-flex items-center justify-center shrink-0 ${SIZE_MAP[size]} ${className}`}>
      {fanRank && (
        <>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-[38%] rounded-full z-0 fan-aura-${fanRank}`}
          />
          {fanRank === 1 && size !== 'xs' && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-[44%] rounded-full z-0 fan-rays-1"
            />
          )}
        </>
      )}
      <SmartImage
        src={src}
        alt={name}
        fallbackLabel={name}
        variant="avatar"
        className={`relative z-[1] w-full h-full rounded-full object-cover ring-2 ${
          fanRank === 1
            ? 'ring-amber-300/95'
            : fanRank === 2
              ? 'ring-sky-200/90'
              : fanRank === 3
                ? 'ring-orange-300/90'
                : isFoxCyber
                  ? 'ring-sky-400/80'
                  : 'ring-white/80 dark:ring-slate-800'
        }`}
      />
      {hasImage && deco && (
        <img
          src={deco.image}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`pointer-events-none select-none absolute z-10 max-w-none w-[152.5%] h-[152.5%] left-[-26.25%] top-[-35.6%] object-contain ${
            deco.imageClassName || ''
          }`}
        />
      )}
      {isFoxCyber && size !== 'xs' && (
        <span aria-hidden="true" className="pointer-events-none absolute -inset-[24%] z-20">
          <span className="fan-sparkle absolute top-[4%] left-[8%] w-1.5 h-1.5 rounded-full bg-orange-200 shadow-[0_0_6px_#fb923c]" style={{ animationDelay: '0s' }} />
          <span className="fan-sparkle absolute top-[6%] right-[8%] w-1.5 h-1.5 rounded-full bg-cyan-200 shadow-[0_0_6px_#22d3ee]" style={{ animationDelay: '0.6s' }} />
          <span className="fan-sparkle absolute bottom-[12%] left-[2%] w-1 h-1 rounded-full bg-orange-300 shadow-[0_0_5px_#ff7b00]" style={{ animationDelay: '1.1s' }} />
          <span className="fan-sparkle absolute bottom-[14%] right-[2%] w-1 h-1 rounded-full bg-sky-200 shadow-[0_0_5px_#00d4ff]" style={{ animationDelay: '1.4s' }} />
        </span>
      )}
      {!hasImage && hasSvg && deco && (
        <div
          className="pointer-events-none absolute -inset-[18%] z-10"
          // Safe: SVG strings come exclusively from static trusted constants in AVATAR_DECORATIONS
          dangerouslySetInnerHTML={{ __html: deco.svg }}
        />
      )}
      {showParticles && fanRank === 1 && (
        <span aria-hidden="true" className="pointer-events-none absolute -inset-[26%] z-20">
          <span className="fan-sparkle absolute top-0 left-[14%] w-1.5 h-1.5 rounded-full bg-amber-100 shadow-[0_0_6px_#fde047]" style={{ animationDelay: '0s' }} />
          <span className="fan-sparkle absolute top-[22%] right-0 w-1.5 h-1.5 rounded-full bg-yellow-200 shadow-[0_0_6px_#f59e0b]" style={{ animationDelay: '0.6s' }} />
          <span className="fan-sparkle absolute bottom-[14%] left-0 w-1 h-1 rounded-full bg-amber-200 shadow-[0_0_5px_#fde047]" style={{ animationDelay: '1.1s' }} />
          <span className="fan-sparkle absolute bottom-[4%] right-[16%] w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_6px_#fbbf24]" style={{ animationDelay: '1.5s' }} />
        </span>
      )}
      {showParticles && fanRank === 2 && (
        <span aria-hidden="true" className="pointer-events-none absolute -inset-[24%] z-20">
          <span className="fan-sparkle absolute top-[6%] left-[12%] w-1.5 h-1.5 rounded-full bg-sky-100 shadow-[0_0_6px_#38bdf8]" style={{ animationDelay: '0.2s' }} />
          <span className="fan-sparkle absolute top-[30%] right-0 w-1 h-1 rounded-full bg-white shadow-[0_0_5px_#bae6fd]" style={{ animationDelay: '0.9s' }} />
          <span className="fan-sparkle absolute bottom-[10%] left-[20%] w-1 h-1 rounded-full bg-cyan-200 shadow-[0_0_5px_#38bdf8]" style={{ animationDelay: '1.4s' }} />
        </span>
      )}
      {showParticles && fanRank === 3 && (
        <span aria-hidden="true" className="pointer-events-none absolute -inset-[22%] z-20">
          <span className="fan-ember absolute bottom-[18%] left-[8%] w-1 h-1 rounded-full bg-orange-200 shadow-[0_0_5px_#fb923c]" style={{ animationDelay: '0s' }} />
          <span className="fan-ember absolute bottom-[26%] right-[8%] w-1.5 h-1.5 rounded-full bg-amber-200 shadow-[0_0_6px_#f97316]" style={{ animationDelay: '0.8s' }} />
          <span className="fan-ember absolute bottom-[10%] left-[48%] w-1 h-1 rounded-full bg-orange-300 shadow-[0_0_5px_#ea580c]" style={{ animationDelay: '1.4s' }} />
        </span>
      )}
    </div>
  );
}
