import {
  BANNED_WORDS,
  CAPSULE_POOL,
  COMMUNITY_TITLES,
  HORROR_ROUNDS_CONFIG,
  LEVEL_TITLES,
  ROLE_TIERS,
  WORKSHOP_CONSTANTS,
  type CommunityRankKey,
} from './constants';
import type { CapsuleItem, RoleTier, UserRecord, WorkshopStats } from './types';

export function formatNum(n: number | undefined | null): string {
  return (Number(n) || 0).toLocaleString();
}

export function formatCompact(n: number | undefined | null): string {
  const num = Number(n) || 0;
  if (num < 1000) return num.toLocaleString();
  const units = [
    { v: 1e15, s: ' พันล้านล้าน' },
    { v: 1e12, s: ' ล้านล้าน' },
    { v: 1e9, s: ' พันล้าน' },
    { v: 1e6, s: ' ล้าน' },
    { v: 1e5, s: ' แสน' },
    { v: 1e4, s: ' หมื่น' },
    { v: 1e3, s: ' พัน' },
  ];
  for (const u of units) {
    if (num >= u.v) {
      const val = num / u.v;
      const str = val >= 100 ? Math.floor(val).toString() : val.toFixed(1).replace(/\.0$/, '');
      return `${str}${u.s}`;
    }
  }
  return num.toLocaleString();
}

export function getBangkokDateStr(offsetDays = 0, nowMs = Date.now()): string {
  const d = new Date(nowMs + 7 * 3600 * 1000 + offsetDays * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

// Level formula preserved verbatim from original BGT site
export function getHeartsForLevel(lv: number): number {
  if (lv <= 1) return 0;
  const n = lv - 1;
  return Math.floor(8 * n + 0.45 * Math.pow(n, 2.35) + 0.000004 * Math.pow(n, 4.3));
}

export function getLevelFromHearts(hearts: number): number {
  const h = Math.max(0, Number(hearts) || 0);
  if (h < 8) return 1;
  let lv = Math.floor(Math.pow(h / 12, 0.42)) + 1;
  while (getHeartsForLevel(lv + 1) <= h) lv++;
  while (lv > 1 && getHeartsForLevel(lv) > h) lv--;
  return lv;
}

export function getRarityByLevel(lv: number): { cls: string; name: string } {
  if (lv >= 1000) return { cls: 'rarity-god', name: 'GOD' };
  if (lv >= 500) return { cls: 'rarity-cosmic', name: 'COSMIC' };
  if (lv >= 300) return { cls: 'rarity-mythic', name: 'MYTHIC' };
  if (lv >= 200) return { cls: 'rarity-legendary', name: 'LEGENDARY' };
  if (lv >= 160) return { cls: 'rarity-crimson', name: 'CRIMSON' };
  if (lv >= 130) return { cls: 'rarity-magenta', name: 'MAGENTA' };
  if (lv >= 100) return { cls: 'rarity-epic', name: 'EPIC' };
  if (lv >= 75) return { cls: 'rarity-indigo', name: 'INDIGO' };
  if (lv >= 50) return { cls: 'rarity-rare', name: 'RARE' };
  if (lv >= 25) return { cls: 'rarity-teal', name: 'TEAL' };
  if (lv >= 10) return { cls: 'rarity-uncommon', name: 'UNCOMMON' };
  return { cls: 'rarity-common', name: 'COMMON' };
}

export function getLevelData(hearts: number) {
  const safeH = Math.max(0, Number(hearts) || 0);
  const lv = getLevelFromHearts(safeH);
  let titleObj = LEVEL_TITLES[0];
  for (let i = LEVEL_TITLES.length - 1; i >= 0; i--) {
    if (lv >= LEVEL_TITLES[i].minLv) {
      titleObj = LEVEL_TITLES[i];
      break;
    }
  }
  const rarity = getRarityByLevel(lv);
  const curMin = getHeartsForLevel(lv);
  const nextMin = getHeartsForLevel(lv + 1);
  const span = Math.max(1, nextMin - curMin);
  const progress = Math.min(100, Math.floor(((safeH - curMin) / span) * 100));
  return {
    level: lv,
    title: titleObj.title,
    badge: `Lv.${formatNum(lv)} ${titleObj.title}`,
    rarity,
    curMin,
    nextMin,
    progress,
  };
}

export function getRoleTierMeta(tier: number): RoleTier | null {
  return ROLE_TIERS.find((r) => r.tier === tier) || null;
}

export function getDonateTierFromAmount(amount: number): number {
  const a = Number(amount) || 0;
  if (a >= 1000) return 4;
  if (a >= 500) return 3;
  if (a >= 300) return 2;
  if (a > 0) return 1;
  return 0;
}

export function getEffectiveRoleTier(roleTier?: number, donateAmount?: number): number {
  const r = Number(roleTier) || 0;
  if (r === 99) return 99;
  return Math.max(r, getDonateTierFromAmount(Number(donateAmount) || 0));
}

export function getDonateDailyPointBonus(tier: number): number {
  const t = Number(tier) || 0;
  if (t >= 4) return 500;
  if (t === 3) return 350;
  if (t === 2) return 200;
  if (t === 1) return 100;
  return 0;
}

export function getGenkiStageData(norm: number) {
  if (norm >= 0.95) return { stage: 5, mult: 2.0, r: 168, g: 85, b: 247, hex: '#a855f7', bolt: '#f3e8ff', label: 'MAX x2.0' };
  if (norm >= 0.78) return { stage: 4, mult: 1.8, r: 239, g: 68, b: 68, hex: '#ef4444', bolt: '#fecaca', label: 'x1.8' };
  if (norm >= 0.58) return { stage: 3, mult: 1.6, r: 245, g: 158, b: 11, hex: '#f59e0b', bolt: '#fef08a', label: 'x1.6' };
  if (norm >= 0.38) return { stage: 2, mult: 1.4, r: 16, g: 185, b: 129, hex: '#10b981', bolt: '#a7f3d0', label: 'x1.4' };
  if (norm >= 0.18) return { stage: 1, mult: 1.2, r: 37, g: 99, b: 235, hex: '#2563eb', bolt: '#93c5fd', label: 'x1.2' };
  return { stage: 0, mult: 1.0, r: 56, g: 189, b: 248, hex: '#38bdf8', bolt: '#bae6fd', label: 'x1.0' };
}

export function getFarmStepInfo(farmedToday: number): { rate: number; rateText: string } {
  if (farmedToday < 500) return { rate: 1.0, rateText: '100%' };
  if (farmedToday < 1000) return { rate: 0.5, rateText: '50%' };
  if (farmedToday < 1500) return { rate: 0.25, rateText: '25%' };
  if (farmedToday < 2000) return { rate: 0.1, rateText: '10%' };
  return { rate: 0.02, rateText: '2%' };
}

export function getNextVoteCost(votesToday: number): { cost: number; tierLabel: string } {
  if (votesToday < 5) return { cost: 50, tierLabel: 'ราคาปกติ' };
  if (votesToday < 10) return { cost: 100, tierLabel: 'เกินโควต้า x2' };
  if (votesToday < 15) return { cost: 250, tierLabel: 'ทุ่มหนัก x5' };
  return { cost: 500, tierLabel: 'โซนสุลต่าน x10' };
}

export function sanitizeTrustedGameUrl(raw: string): {
  ok: boolean;
  url: string;
  hostLabel: string;
} {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { ok: true, url: '', hostLabel: '' };

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, url: '', hostLabel: '' };
    }
    if (parsed.username || parsed.password) {
      return { ok: false, url: '', hostLabel: '' };
    }

    const host = parsed.hostname.toLowerCase();
    const isItch = host === 'itch.io' || /^[a-z0-9-]+\.itch\.io$/.test(host);
    const isSteam = host === 'store.steampowered.com' || host === 'steamcommunity.com';
    const isVndb = host === 'vndb.org';
    const isBooth = host === 'booth.pm' || /^[a-z0-9-]+\.booth\.pm$/.test(host);
    const isDlsite = host === 'www.dlsite.com' || host === 'dlsite.com';
    const isGameJolt = host === 'gamejolt.com' || host === 'www.gamejolt.com';

    if (!isItch && !isSteam && !isVndb && !isBooth && !isDlsite && !isGameJolt) {
      return { ok: false, url: '', hostLabel: '' };
    }

    parsed.protocol = 'https:';
    const hostLabel = isItch
      ? 'itch.io'
      : isSteam
        ? 'Steam'
        : isVndb
          ? 'VNDB'
          : isBooth
            ? 'BOOTH'
            : isDlsite
              ? 'DLsite'
              : 'Game Jolt';

    return { ok: true, url: parsed.href, hostLabel };
  } catch {
    return { ok: false, url: '', hostLabel: '' };
  }
}

export function hasBannedText(str: string): boolean {
  const s = String(str || '').toLowerCase().replace(/\s+/g, '');
  return BANNED_WORDS.some((w) => s.includes(w.toLowerCase()));
}

export function getWorkshopStats(uData?: UserRecord | null): WorkshopStats {
  const u = uData || {};
  const realGifts = Math.max(0, Number(u.xmasGiftCountV2) || 0);
  const bonusExp = Math.max(0, Number(u.xmasWorkshopBonusExp) || 0);
  const totalExp = realGifts + bonusExp;

  const lv = Math.min(25, Math.floor(totalExp / 20) + 1);
  const ratio = Math.min(1, totalExp / WORKSHOP_CONSTANTS.MAX_EXP_FOR_3S);
  const craftMs = Math.max(3000, Math.round(15000 - ratio * 12000));
  const rareChance = Math.min(45, Math.round(10 + ratio * 35));
  const commonPts = Math.round(25 + ratio * 35);

  const bagLv = Math.min(5, Math.max(0, Number(u.xmasBagLv) || 0));
  const maxBag = 5 + bagLv * 2;

  const luckLv = Math.min(5, Math.max(0, Number(u.xmasLuckLv) || 0));
  const epicChance = +(3.0 + luckLv * 0.5).toFixed(1);
  const legChance = +(0.5 + luckLv * 0.1).toFixed(1);

  const elfSpeedLv = Math.min(5, Math.max(0, Number(u.xmasElfSpeedLv) || 0));
  const elfCountLv = Math.min(5, Math.max(0, Number(u.xmasElfCountLv) || 0));
  const elfIntervalSec = Math.max(30, 120 - elfSpeedLv * 18);
  const elfBatch = 1 + elfCountLv;

  return {
    realGifts,
    bonusExp,
    exp: totalExp,
    lv,
    craftMs,
    craftSec: (craftMs / 1000).toFixed(1),
    rareChance,
    commonPts,
    bagLv,
    maxBag,
    luckLv,
    epicChance,
    legChance,
    elfSpeedLv,
    elfCountLv,
    elfIntervalSec,
    elfBatch,
  };
}

export function getWorkshopRankMeta(exp: number) {
  const n = Number(exp) || 0;
  if (n >= 500) return { tier: 5, cls: 'ws-5', name: '🎅👑 จักรพรรดิโรงงานซานต้า (MAX)' };
  if (n >= 250) return { tier: 4, cls: 'ws-4', name: '🏭✨ เจ้าสัวโรงงานของขวัญ' };
  if (n >= 100) return { tier: 3, cls: 'ws-3', name: '🎁💜 ปรมาจารย์ห่อของขวัญ' };
  if (n >= 30) return { tier: 2, cls: 'ws-2', name: '🧝‍♂️💙 เอลฟ์ช่างฝีมือ' };
  if (n >= 1) return { tier: 1, cls: 'ws-1', name: '🎄🌱 เอลฟ์ฝึกหัด' };
  return null;
}

export const XMAS_EVENT_CONFIG = {
  DAILY_SEND_CAP: 20,
  DAILY_FULL_REWARD_CAP: 20,
  COMMUNITY_GOAL_STARS: 500,
  MAX_WISH_LEN: 80,
} as const;

export function getXmasLegacyPerk(uData?: UserRecord | null) {
  const u = uData || {};
  const investedLv =
    Math.min(5, Math.max(0, Number(u.xmasBagLv) || 0)) +
    Math.min(5, Math.max(0, Number(u.xmasLuckLv) || 0)) +
    Math.min(5, Math.max(0, Number(u.xmasElfSpeedLv) || 0)) +
    Math.min(5, Math.max(0, Number(u.xmasElfCountLv) || 0));
  const bonusExp = Math.max(0, Number(u.xmasWorkshopBonusExp) || 0);
  const legacyGifts = Math.max(0, Number(u.xmasGiftCountV2) || 0);
  const totalScore = investedLv * 2 + Math.floor(bonusExp / 25);
  return {
    hasLegacyPerk: investedLv > 0 || bonusExp > 0,
    investedLv,
    legacyGifts,
    bonusLuckPct: Math.min(18, investedLv),
    bonusStars: Math.min(15, Math.floor(totalScore / 3)),
  };
}

export function getXmasCommunityMilestone(totalStars: number) {
  const safeStars = Math.max(0, Math.floor(Number(totalStars) || 0));
  const goal = XMAS_EVENT_CONFIG.COMMUNITY_GOAL_STARS;
  const pct = Math.min(100, Math.round((safeStars / goal) * 100));
  const tier = pct >= 100 ? 4 : pct >= 75 ? 3 : pct >= 50 ? 2 : pct >= 25 ? 1 : 0;
  return {
    totalStars: safeStars,
    goal,
    pct,
    tier,
    milestones: [25, 50, 75, 100].map((target) => ({
      target,
      reached: pct >= target,
    })),
  };
}

export function rollGiftQuality(st: WorkshopStats, rng = Math.random()) {
  const r = rng * 100;
  const cMythic = 0.01;
  const cLeg = cMythic + st.legChance;
  const cEpic = cLeg + st.epicChance;
  const cRare = cEpic + st.rareChance;

  if (r < cMythic) {
    return { tier: 'mythic' as const, label: '🌈 MYTHIC จักรวาลทองคำ (0.01%!)', pts: 10000, ach: 'ws_hit_myth' };
  }
  if (r < cLeg) {
    return { tier: 'legend' as const, label: `👑 LEGENDARY ทองคำซานต้า (${st.legChance}%)`, pts: 2000, ach: 'ws_hit_leg' };
  }
  if (r < cEpic) {
    return { tier: 'epic' as const, label: `💜 EPIC คริสตัลหิมะ (${st.epicChance}%)`, pts: 400, ach: 'ws_hit_epic' };
  }
  if (r < cRare) {
    return { tier: 'rare' as const, label: `💙 RARE ริบบิ้นเงิน (${st.rareChance}%)`, pts: 100, ach: null };
  }
  return { tier: 'common' as const, label: '🎁 กล่องธรรมดา', pts: st.commonPts, ach: null };
}

export function rollOneCapsule(guaranteedRPlus = false, rng = Math.random()): CapsuleItem {
  const pool = guaranteedRPlus
    ? CAPSULE_POOL.filter((c) => ['jackpot', 'ssr', 'sr', 'r_plus'].includes(c.id))
    : CAPSULE_POOL;
  const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
  let target = rng * totalWeight;
  for (const item of pool) {
    target -= item.weight;
    if (target <= 0) return item;
  }
  return pool[pool.length - 1];
}

export function checkHorrorEasterEggCondition(
  ratings: number[],
  praise: string,
  fix: string
): boolean {
  if (ratings.length !== 4) return false;
  const allOne = ratings.every((v) => Number(v) === 1);
  return allOne && praise.trim() === '' && fix.trim() === '';
}

export function getHorrorRoundConfig(curseCount: number) {
  const idx = Math.min(3, Math.max(0, (Number(curseCount) || 1) - 1));
  return HORROR_ROUNDS_CONFIG[idx];
}

export function getTopApologyRequirement(curseCount: number): number {
  const c = Math.max(1, Number(curseCount) || 1);
  return 5 + (c - 1) * 2;
}

export function getEvalScoreTier(total: number) {
  if (total >= 18) {
    return {
      label: 'ยอดเยี่ยมไร้ที่ติ',
      colorClass: 'text-emerald-600 dark:text-emerald-400',
      badge: 'S+',
      message: 'ขอบคุณสำหรับกำลังใจสุดอบอุ่นครับ ทีมแปลมีไฟสุดๆ เลย! 🐾',
    };
  }
  if (total >= 14) {
    return {
      label: 'ดีมาก น่าประทับใจ',
      colorClass: 'text-sky-600 dark:text-sky-400',
      badge: 'A',
      message: 'ดีใจที่ชอบงานแปลนะครับ จะพัฒนาให้ดียิ่งขึ้นไปอีก!',
    };
  }
  if (total >= 9) {
    return {
      label: 'พอใช้ ยังพัฒนาได้อีก',
      colorClass: 'text-amber-600 dark:text-amber-400',
      badge: 'B',
      message: 'ขอบคุณสำหรับคำติชมครับ ช่วยเขียนจุดที่ควรแก้เพิ่มได้นะ',
    };
  }
  return {
    label: 'ต้องปรับปรุงเร่งด่วน',
    colorClass: 'text-rose-600 dark:text-rose-400',
    badge: 'C',
    message: 'โปรดบอกจุดที่พบปัญหาเพื่อให้ทีมแปลแก้ไขได้อย่างตรงจุดนะครับ...',
  };
}

export const MEMBER_FREE_DECORATIONS = new Set([
  'none',
  'fox_ears',
  'sakura',
  'xmas',
  'cyber',
  'fire',
]);

export const VIP_DECORATIONS = new Set([
  'celestial',
  'ac_frame_3',
  'krathong_supreme',
]);

export const ADMIN_DECORATIONS = new Set([
  'admin_cosmic',
  'admin_fox_cyber',
]);

const RANK_ORDER: Record<CommunityRankKey, number> = {
  member: 0,
  vip: 1,
  admin: 2,
};

export function getCommunityRank(
  effectiveTier: number,
  opts?: { isVoteAdmin?: boolean; donateAmount?: number; devSupporter?: boolean }
): CommunityRankKey {
  if (opts?.isVoteAdmin || effectiveTier === 99) return 'admin';
  if (effectiveTier >= 1 || Number(opts?.donateAmount) > 0 || Boolean(opts?.devSupporter)) {
    return 'vip';
  }
  return 'member';
}

export function isRankSufficient(userRank: CommunityRankKey, minRank: CommunityRankKey): boolean {
  return RANK_ORDER[userRank] >= RANK_ORDER[minRank];
}

export function isTitleUnlockedForRank(
  title: string | undefined | null,
  rank: CommunityRankKey
): boolean {
  if (!title) return true;
  const matched = COMMUNITY_TITLES.find((t) => t.title === title);
  if (!matched) return false;
  return isRankSufficient(rank, matched.minRank);
}

export function isDecorationUnlocked(
  decoId: string,
  uData: UserRecord | null | undefined,
  opts?: {
    uid?: string;
    isVoteAdmin?: boolean;
    localHorrorUnlocked?: boolean;
    localHorrorTier?: number;
    localCurseKingUnlocked?: boolean;
    localAcTier?: number;
    hasLkFrame?: boolean;
    quizTopRank?: 1 | 2 | 3 | null;
  }
): boolean {
  if (!decoId || decoId === 'none') return true;
  const u = uData || {};
  const effTier = getEffectiveRoleTier(u.roleTier, u.donateAmount);
  const rank = getCommunityRank(effTier, {
    isVoteAdmin: opts?.isVoteAdmin,
    donateAmount: u.donateAmount,
    devSupporter: u.devSupporter,
  });

  if (MEMBER_FREE_DECORATIONS.has(decoId)) return true;
  if (VIP_DECORATIONS.has(decoId)) return isRankSufficient(rank, 'vip');
  if (ADMIN_DECORATIONS.has(decoId)) return isRankSufficient(rank, 'admin');
  return false;
}

/**
 * Non-destructive fallback for legacy profiles stored in Firebase.
 * Never throws and never deletes user data — maps retired/unearned titles & frames
 * back to standard BGT Member defaults automatically on render.
 */
export function resolveSafeCommunityCosmetics(
  userRecord: UserRecord | null | undefined,
  opts?: { isVoteAdmin?: boolean; roleTierOverride?: number }
): {
  effectiveTier: number;
  rank: CommunityRankKey;
  decoration: string;
  equippedTitle: string;
  usedFallback: boolean;
} {
  const u = userRecord || {};
  const mergedTier = Math.max(Number(u.roleTier) || 0, Number(opts?.roleTierOverride) || 0);
  const effectiveTier = getEffectiveRoleTier(mergedTier, u.donateAmount);
  const rank = getCommunityRank(effectiveTier, {
    isVoteAdmin: opts?.isVoteAdmin,
    donateAmount: u.donateAmount,
    devSupporter: u.devSupporter,
  });

  const rawDeco = typeof u.decoration === 'string' && u.decoration.trim() ? u.decoration.trim() : 'none';
  const decoOk = isDecorationUnlocked(
    rawDeco,
    { ...u, roleTier: mergedTier },
    { isVoteAdmin: opts?.isVoteAdmin }
  );
  const decoration = decoOk ? rawDeco : 'none';

  const rawTitle = typeof u.equippedTitle === 'string' ? u.equippedTitle.trim() : '';
  const titleOk = !rawTitle || isTitleUnlockedForRank(rawTitle, rank);
  const equippedTitle = titleOk ? rawTitle : '✨ สมาชิก BGT';

  return {
    effectiveTier,
    rank,
    decoration,
    equippedTitle,
    usedFallback: (!decoOk && rawDeco !== 'none') || (!titleOk && rawTitle !== ''),
  };
}

const QUIZ_FAN_DECO_TO_RANK: Record<string, 1 | 2 | 3> = {
  quiz_fan_1: 1,
  quiz_fan_2: 2,
  quiz_fan_3: 3,
};

const QUIZ_FAN_TITLE_TO_RANK: Record<string, 1 | 2 | 3> = {
  '🏆 แฟนตัวยงอันดับ 1 BGT': 1,
  '🥈 แฟนตัวยงอันดับ 2 BGT': 2,
  '🥉 แฟนตัวยงอันดับ 3 BGT': 3,
};

/** ริบกรอบ/ฉายาแฟนตัวยง Top 3 อัตโนมัติทันทีหากอันดับของผู้เล่นเปลี่ยนหรือโดนแซง */
export function resolveEffectiveQuizCosmetics(
  decorationId: string | undefined | null,
  equippedTitle: string | undefined | null,
  quizTopRank: 1 | 2 | 3 | null | undefined
): { decoration: string; equippedTitle: string; revoked: boolean } {
  const safeDeco = String(decorationId || 'none');
  const safeTitle = String(equippedTitle || '');
  let revoked = false;
  let finalDeco = safeDeco;
  let finalTitle = safeTitle;

  const neededDecoRank = QUIZ_FAN_DECO_TO_RANK[safeDeco];
  if (neededDecoRank && neededDecoRank !== quizTopRank) {
    finalDeco = 'none';
    revoked = true;
  }

  const neededTitleRank = QUIZ_FAN_TITLE_TO_RANK[safeTitle];
  if (neededTitleRank && neededTitleRank !== quizTopRank) {
    finalTitle = '';
    revoked = true;
  }

  return { decoration: finalDeco, equippedTitle: finalTitle, revoked };
}

export const VALID_PAGE_IDS = [
  'home',
  'projects',
  'updates',
  'vote',
  'eval',
  'donate',
  'dev',
] as const;

export type ValidPageId = (typeof VALID_PAGE_IDS)[number];

export function parsePageFromHash(hash: string): ValidPageId | null {
  if (!hash || hash.includes('access_token=')) return null;
  const clean = hash.replace(/^#\/?/, '').split('?')[0].trim().toLowerCase();
  if (!clean) return 'home';
  if ((VALID_PAGE_IDS as readonly string[]).includes(clean)) {
    return clean as ValidPageId;
  }
  // Friendly aliases (separated Rank / Quiz / Minigame routes redirect cleanly to home)
  const aliasMap: Record<string, ValidPageId> = {
    review: 'eval',
    rate: 'eval',
    score: 'eval',
    games: 'projects',
    news: 'updates',
    devlog: 'updates',
    devlogs: 'updates',
    changelog: 'updates',
    wish: 'vote',
    rank: 'home',
    ranks: 'home',
    ranking: 'home',
    support: 'donate',
    creators: 'dev',
    quiz: 'home',
    gacha: 'home',
    minigame: 'home',
    'game-quiz': 'home',
  };
  return aliasMap[clean] || null;
}

export function buildPageHash(pageId: string): string {
  if (pageId === 'home' || !(VALID_PAGE_IDS as readonly string[]).includes(pageId)) {
    return '#/';
  }
  return `#/${pageId}`;
}

export function isDecemberChristmasWindow(nowMs = Date.now()): boolean {
  const bkk = new Date(nowMs + 7 * 3600 * 1000);
  const m = bkk.getUTCMonth(); // 0=Jan, 11=Dec
  const d = bkk.getUTCDate();
  return m === 11 || (m === 0 && d <= 5);
}

/** Strict safe href validator — blocks javascript:, data:, vbscript:, and credentials */
export function sanitizeSafeHref(raw: string | undefined | null): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const parsed = new URL(s);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    if (parsed.username || parsed.password) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

/** Strict safe image URL/data-URI validator — blocks SVG data URIs and script schemes */
export function sanitizeSafeImageSrc(raw: string | undefined | null, maxLen = 400_000): string {
  const s = String(raw || '').trim();
  if (!s || s.length > maxLen) return '';
  // Allow clean local relative asset path under images/ (including subfolders) without traversal
  if (/^images\/[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)*$/.test(s) && !s.includes('..')) return s;
  // Allow safe raster data URIs only (explicitly blocks image/svg+xml!)
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(s)) {
    return s;
  }
  return sanitizeSafeHref(s);
}

/** Detect temporary signed Discord CDN attachment URLs that expire after ~24h */
export function isExpiringDiscordCdnUrl(raw: string | undefined | null): boolean {
  const s = String(raw || '').trim();
  if (!s) return false;
  try {
    const parsed = new URL(s);
    const host = parsed.hostname.toLowerCase();
    if (host !== 'cdn.discordapp.com' && host !== 'media.discordapp.net') return false;
    const p = parsed.pathname.toLowerCase();
    if (p.startsWith('/attachments/') || p.startsWith('/ephemeral-attachments/')) return true;
    return parsed.searchParams.has('ex') && parsed.searchParams.has('hm');
  } catch {
    return false;
  }
}

/** Check whether a signed Discord CDN attachment URL has already passed its hex `ex` expiry */
export function isDiscordCdnUrlExpired(raw: string | undefined | null, nowMs = Date.now()): boolean {
  if (!isExpiringDiscordCdnUrl(raw)) return false;
  try {
    const parsed = new URL(String(raw).trim());
    const exHex = parsed.searchParams.get('ex') || '';
    if (!/^[0-9a-f]+$/i.test(exHex)) return false;
    const exSec = parseInt(exHex, 16);
    if (!Number.isFinite(exSec) || exSec <= 0) return false;
    return exSec * 1000 <= nowMs;
  } catch {
    return false;
  }
}

const LOCAL_GAME_COVER_FALLBACKS: ReadonlyArray<{ pattern: RegExp; cover: string }> = [
  { pattern: /\bsmoke\s*room\b/i, cover: 'images/smoke.jpg' },
  { pattern: /\btavern\s*of\s*spear\b/i, cover: 'images/tavern.jpg' },
  { pattern: /\bpromises\s*to\s*keep\b/i, cover: 'images/promises.jpg' },
  { pattern: /\bdo\s*not\s*kill\s*me\s*jacob\b|\bjacob\b/i, cover: 'images/jacob.jpg' },
  { pattern: /\bafter\s*class\b/i, cover: 'images/afterclass.jpg' },
  { pattern: /\barches\b/i, cover: 'images/arches.jpg' },
  { pattern: /\brepeat\b/i, cover: 'images/repeat.jpg' },
  { pattern: /\becho\b/i, cover: 'images/echo.jpg' },
  { pattern: /\b2\s*hours\b/i, cover: 'images/2hours.jpg' },
  { pattern: /\bgrove\b/i, cover: 'images/grove.jpg' },
  { pattern: /\bflagon\b/i, cover: 'images/flagon.jpg' },
  { pattern: /\btemptation\b/i, cover: 'images/temptation.jpg' },
];

/** Match a project title to a bundled local fallback cover image under images/ */
export function findFallbackGameCover(title: string | undefined | null): string {
  const s = String(title || '').trim();
  if (!s) return '';
  const hit = LOCAL_GAME_COVER_FALLBACKS.find((entry) => entry.pattern.test(s));
  return hit ? hit.cover : '';
}

/** Validate uploaded image File (blocks SVG and oversized files before compression) */
export function validateImageUploadFile(file: { type: string; size: number }, maxBytes = 5 * 1024 * 1024): {
  ok: boolean;
  reason?: string;
} {
  const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];
  if (!allowed.includes((file.type || '').toLowerCase())) {
    return { ok: false, reason: 'รองรับเฉพาะไฟล์รูป JPG, PNG, WebP หรือ GIF เท่านั้น (ไม่รองรับ SVG)' };
  }
  if (file.size <= 0 || file.size > maxBytes) {
    return { ok: false, reason: 'ขนาดไฟล์รูปต้องไม่เกิน 5 MB ครับ' };
  }
  return { ok: true };
}

/** Strictly verify whether a user is allowed to verify/access admin UI controls */
export function isVerifiedVoteAdmin(user: { provider?: string; isVoteAdmin?: boolean } | null | undefined): boolean {
  return Boolean(user && user.provider === 'discord' && user.isVoteAdmin === true);
}

/** Detect repeated low ratings (Chara-style EXE trigger) */
export function isLowEvaluationScore(ratings: number[]): boolean {
  if (ratings.length !== 4) return false;
  const total = ratings.reduce((acc, v) => acc + (Number(v) || 0), 0);
  return total <= 8;
}

/** Sanitize Thai Mod Hub spotlight config before saving or rendering */
export function sanitizeThaiModHubConfig(raw: Partial<{
  title: string;
  subtitle: string;
  description: string;
  version: string;
  pcUrl: string;
  mobileUrl: string;
  cover: string;
}>) {
  return {
    title: String(raw.title || 'Thai Mod Hub').trim().slice(0, 80) || 'Thai Mod Hub',
    subtitle: String(raw.subtitle || '').trim().slice(0, 120),
    description: String(raw.description || '').trim().slice(0, 600),
    version: String(raw.version || '').trim().slice(0, 24),
    pcUrl: sanitizeSafeHref(raw.pcUrl),
    mobileUrl: sanitizeSafeHref(raw.mobileUrl),
    cover: sanitizeSafeImageSrc(raw.cover, 400_000),
  };
}
/** Strictly validate a single Firebase Realtime Database key segment */
export function isSafeDbKey(raw: string | undefined | null): boolean {
  const s = String(raw ?? '').trim();
  if (!s || s.length > 128) return false;
  if (s === '__proto__' || s === 'constructor' || s === 'prototype') return false;
  // Firebase RTDB forbids ., $, #, [, ], /, and ASCII control chars
  return /^[a-zA-Z0-9_-]+$/.test(s);
}

/** Lightweight frontend anti-spam cooldown (30 minutes per game) for evaluations */
export const EVAL_COOLDOWN_MS = 30 * 60 * 1000;

/**
 * Detect spam text containing 6 or more identical consecutive non-whitespace characters
 * (e.g. "111111", "666666", "aaaaaa"). Empty text returns false.
 */
export function hasRepeatedSpamChars(text: string | undefined | null, minRepeat = 6): boolean {
  const s = String(text ?? '');
  if (!s.trim()) return false;
  const repeatTail = Math.max(1, Math.floor(minRepeat) - 1);
  const pattern = new RegExp(`(\\S)\\1{${repeatTail},}`, 'u');
  return pattern.test(s);
}

/** Return remaining cooldown milliseconds (>= 0) for a given game evaluation */
export function getEvalCooldownRemainingMs(
  cooldownMap: Record<string, number> | null | undefined,
  gameName: string,
  nowMs = Date.now(),
  cooldownMs = EVAL_COOLDOWN_MS
): number {
  if (!cooldownMap || !gameName) return 0;
  const lastMs = Number(cooldownMap[gameName]);
  if (!Number.isFinite(lastMs) || lastMs <= 0) return 0;
  const remaining = cooldownMs - (nowMs - lastMs);
  return remaining > 0 ? remaining : 0;
}

/** Prune expired or invalid entries from the evaluation cooldown map */
export function pruneEvalCooldownMap(
  cooldownMap: Record<string, number> | null | undefined,
  nowMs = Date.now(),
  cooldownMs = EVAL_COOLDOWN_MS
): Record<string, number> {
  const next: Record<string, number> = {};
  if (!cooldownMap || typeof cooldownMap !== 'object') return next;
  for (const [key, value] of Object.entries(cooldownMap)) {
    const ts = Number(value);
    if (key && Number.isFinite(ts) && ts > 0 && nowMs - ts < cooldownMs && nowMs >= ts - 60_000) {
      next[key] = ts;
    }
  }
  return next;
}

/** Shared daily support quota across VoteWishPage (Discord + web) and DevPage (resets midnight UTC+7) */
export const DAILY_SUPPORT_QUOTA_LIMIT = 5;

export interface DailyQuotaState {
  dateKey: string;
  used: number;
  remaining: number;
  limit: number;
}

export function getDailyQuotaState(
  record: { dailyQuotaDate?: unknown; dailyQuotaCount?: unknown } | null | undefined,
  nowMs = Date.now(),
  limit = DAILY_SUPPORT_QUOTA_LIMIT
): DailyQuotaState {
  const dateKey = getBangkokDateStr(0, nowMs);
  const rawDate = typeof record?.dailyQuotaDate === 'string' ? record.dailyQuotaDate : '';
  const rawCount = Number(record?.dailyQuotaCount);
  const used = rawDate === dateKey && Number.isFinite(rawCount) && rawCount > 0 ? Math.min(limit, Math.floor(rawCount)) : 0;
  return {
    dateKey,
    used,
    remaining: Math.max(0, limit - used),
    limit,
  };
}

