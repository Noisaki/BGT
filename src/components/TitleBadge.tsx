import { QUIZ_FAN_TITLES } from '../lib/constants';
import { getLocalizedTitleByThai, type SiteLang } from '../lib/i18n';

interface TitleBadgeProps {
  rawTitle?: string;
  level?: number;
  lang: SiteLang;
  rank?: 1 | 2 | 3 | null;
  size?: 'xs' | 'sm';
  fallback?: string;
  className?: string;
}

export function detectQuizFanTitleRank(rawTitle?: string, explicitRank?: 1 | 2 | 3 | null): 1 | 2 | 3 | null {
  if (explicitRank === 1 || explicitRank === 2 || explicitRank === 3) return explicitRank;
  if (!rawTitle) return null;
  if (rawTitle === QUIZ_FAN_TITLES[1]) return 1;
  if (rawTitle === QUIZ_FAN_TITLES[2]) return 2;
  if (rawTitle === QUIZ_FAN_TITLES[3]) return 3;
  return null;
}

export function TitleBadge({
  rawTitle,
  level = 1,
  lang,
  rank = null,
  size = 'sm',
  fallback,
  className = '',
}: TitleBadgeProps) {
  const fanRank = detectQuizFanTitleRank(rawTitle, rank);
  const label = rawTitle ? getLocalizedTitleByThai(rawTitle, level, lang) : fallback || '';
  if (!label) return null;

  if (fanRank) {
    const rankCls =
      fanRank === 1
        ? 'fan-title-1'
        : fanRank === 2
          ? 'fan-title-2'
          : 'fan-title-3';
    const sizeCls =
      size === 'xs'
        ? 'px-2 py-0.5 text-[10px] leading-tight'
        : 'px-2.5 py-0.5 text-[11px] leading-snug';
    return (
      <span className={`fan-title-badge ${rankCls} ${sizeCls} max-w-full ${className}`}>
        <span className="relative z-10 truncate">{label}</span>
      </span>
    );
  }

  return <span className={className}>{label}</span>;
}
