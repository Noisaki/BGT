import { COMMUNITY_TITLES, CURSED_TITLES, LEVEL_TITLES, QUIZ_FAN_TITLES } from '../lib/constants';
import { getLocalizedTitleByThai, type SiteLang } from '../lib/i18n';

export type TitleRarityTier =
  | 'fan1'
  | 'fan2'
  | 'fan3'
  | 'cursed'
  | 'mythic'
  | 'legendary'
  | 'epic'
  | 'rare'
  | 'common';

interface TitleBadgeProps {
  rawTitle?: string;
  level?: number;
  roleTier?: number;
  lang: SiteLang;
  rank?: 1 | 2 | 3 | null;
  rarity?: TitleRarityTier;
  size?: 'xs' | 'sm' | 'md';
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

export function resolveTitleRarityTier(params: {
  rawTitle?: string;
  level?: number;
  roleTier?: number;
  rank?: 1 | 2 | 3 | null;
  explicitRarity?: TitleRarityTier;
}): TitleRarityTier {
  if (params.explicitRarity) return params.explicitRarity;
  const fanRank = detectQuizFanTitleRank(params.rawTitle, params.rank);
  if (fanRank === 1) return 'fan1';
  if (fanRank === 2) return 'fan2';
  if (fanRank === 3) return 'fan3';

  const raw = params.rawTitle || '';
  const communityMatch = COMMUNITY_TITLES.find((t) => t.title === raw);
  if (communityMatch) {
    if (communityMatch.minRank === 'admin') return 'mythic';
    if (communityMatch.minRank === 'vip') return 'legendary';
    return 'common';
  }
  if (
    CURSED_TITLES.some((t) => raw === t) ||
    raw.includes('บัญชีที่ถูกลบ') ||
    raw.includes('ผู้เฝ้าดูรอยร้าว') ||
    raw.includes('ARCHIVE #000') ||
    raw.includes('[666]') ||
    raw.includes('ผู้ต้องคำสาป') ||
    raw.includes('ราชาคำสาป') ||
    raw.includes('.EXE')
  ) {
    return 'cursed';
  }
  if (
    (params.roleTier ?? 0) >= 99 ||
    raw.includes('ผู้สร้างจักรวาล') ||
    raw.includes('นักแปล BGT') ||
    raw.includes('จักรพรรดิ') ||
    raw.includes('Creator') ||
    raw.includes('Emperor')
  ) {
    return 'mythic';
  }
  if (
    params.roleTier === 4 ||
    raw.includes('ผู้พิทักษ์ VIP') ||
    raw.includes('ภาคีผู้พิทักษ์นิรันดร์') ||
    raw.includes('Eternal') ||
    raw.includes('เจ้าสัว')
  ) {
    return 'legendary';
  }
  if (
    params.roleTier === 3 ||
    raw.includes('ผู้สนับสนุน BGT') ||
    raw.includes('ผู้พิทักษ์หัวใจ') ||
    raw.includes('ปรมาจารย์')
  ) {
    return 'epic';
  }
  if (params.roleTier === 2 || raw.includes('ผู้ร่วมจารึก')) {
    return 'rare';
  }

  // Fallback by level title threshold when equipped title matches a level title
  const matchedLv = LEVEL_TITLES.find((lt) => lt.title === raw)?.minLv ?? params.level ?? 1;
  if (matchedLv >= 100) return 'mythic';
  if (matchedLv >= 50) return 'legendary';
  if (matchedLv >= 25) return 'epic';
  if (matchedLv >= 10) return 'rare';
  return 'common';
}

const RARITY_CLASS_MAP: Record<TitleRarityTier, string> = {
  fan1: 'fan-title-badge fan-title-1',
  fan2: 'fan-title-badge fan-title-2',
  fan3: 'fan-title-badge fan-title-3',
  cursed: 'fan-title-badge title-tier-cursed',
  mythic: 'fan-title-badge title-tier-mythic',
  legendary: 'fan-title-badge title-tier-legendary',
  epic: 'fan-title-badge title-tier-epic',
  rare: 'title-tier-badge title-tier-rare',
  common: 'title-tier-badge title-tier-common',
};

export function TitleBadge({
  rawTitle,
  level = 1,
  roleTier,
  lang,
  rank = null,
  rarity,
  size = 'sm',
  fallback,
  className = '',
}: TitleBadgeProps) {
  const label = rawTitle ? getLocalizedTitleByThai(rawTitle, level, lang) : fallback || '';
  if (!label) return null;

  const tier = resolveTitleRarityTier({
    rawTitle,
    level,
    roleTier,
    rank,
    explicitRarity: rarity,
  });

  const sizeCls =
    size === 'xs'
      ? 'px-2 py-0.5 text-[10px] leading-tight'
      : size === 'md'
        ? 'px-3 py-1 text-xs leading-snug'
        : 'px-2.5 py-0.5 text-[11px] leading-snug';

  return (
    <span className={`${RARITY_CLASS_MAP[tier]} ${sizeCls} max-w-full ${className}`}>
      <span className="relative z-10 truncate">{label}</span>
    </span>
  );
}
