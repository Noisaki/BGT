import type { PageId, ProjectStatus } from './types';
import type { QuizDifficulty, QuizPowerUpType, QuizReportReason } from './quiz';

export type SiteLang = 'th' | 'en' | 'ja' | 'ko' | 'zh';

export interface SiteLangOption {
  id: SiteLang;
  short: string;
  label: string;
  native: string;
  flag: string;
}

export const SITE_LANGS: SiteLangOption[] = [
  { id: 'th', short: 'TH', label: 'Thai (Thailand)', native: 'ไทย', flag: '🇹🇭' },
  { id: 'en', short: 'EN', label: 'English (United States)', native: 'English', flag: '🇺🇸' },
  { id: 'ja', short: 'JA', label: 'Japanese (Japan)', native: '日本語', flag: '🇯🇵' },
  { id: 'ko', short: 'KO', label: 'Korean (South Korea)', native: '한국어', flag: '🇰🇷' },
  { id: 'zh', short: 'ZH', label: 'Chinese (China)', native: '中文', flag: '🇨🇳' },
];

export function isValidSiteLang(value: unknown): value is SiteLang {
  return value === 'th' || value === 'en' || value === 'ja' || value === 'ko' || value === 'zh';
}

export function nextSiteLang(current: SiteLang): SiteLang {
  if (current === 'th') return 'en';
  if (current === 'en') return 'ja';
  if (current === 'ja') return 'ko';
  if (current === 'ko') return 'zh';
  return 'th';
}

export function pickLang<T>(lang: SiteLang, values: { th: T; en: T; ja: T; ko?: T; zh?: T }): T {
  const picked = values[lang];
  if (picked !== undefined) return picked;
  if (lang === 'ko' || lang === 'zh') return values.en ?? values.th;
  return values.th;
}

export function getDocumentTitle(lang: SiteLang): string {
  return pickLang(lang, {
    th: 'Ben the Game Translator • ศูนย์รวมชุมชนเกมแปลไทยฟรี',
    en: 'Ben the Game Translator • Free Thai Game Translation Hub',
    ja: 'Ben the Game Translator • 無料タイ語ゲーム翻訳コミュニティ',
    ko: 'Ben the Game Translator • 무료 태국어 게임 번역 커뮤니티',
    zh: 'Ben the Game Translator • 免费泰语游戏汉化社区',
  });
}

export function formatCompactLang(n: number, lang: SiteLang): string {
  const num = Number(n) || 0;
  if (lang === 'th') {
    if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')} ล้าน`;
    if (num >= 10_000) return `${(num / 10_000).toFixed(1).replace(/\.0$/, '')} หมื่น`;
    if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
    return num.toLocaleString('en-US');
  }
  if (lang === 'ja') {
    if (num >= 100_000_000) return `${(num / 100_000_000).toFixed(1).replace(/\.0$/, '')}億`;
    if (num >= 10_000) return `${(num / 10_000).toFixed(1).replace(/\.0$/, '')}万`;
    if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
    return num.toLocaleString('en-US');
  }
  if (lang === 'ko') {
    if (num >= 100_000_000) return `${(num / 100_000_000).toFixed(1).replace(/\.0$/, '')}억`;
    if (num >= 10_000) return `${(num / 10_000).toFixed(1).replace(/\.0$/, '')}만`;
    if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
    return num.toLocaleString('en-US');
  }
  if (lang === 'zh') {
    if (num >= 100_000_000) return `${(num / 100_000_000).toFixed(1).replace(/\.0$/, '')}亿`;
    if (num >= 10_000) return `${(num / 10_000).toFixed(1).replace(/\.0$/, '')}万`;
    if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
    return num.toLocaleString('en-US');
  }
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return num.toLocaleString('en-US');
}

export function getNavLabel(pageId: PageId, lang: SiteLang): string {
  const map: Record<PageId, { th: string; en: string; ja: string; ko: string; zh: string }> = {
    home: { th: 'หน้าหลัก', en: 'Home', ja: 'ホーム', ko: '홈', zh: '首页' },
    projects: { th: 'โปรเจกต์', en: 'Projects', ja: 'プロジェクト', ko: '프로젝트', zh: '项目' },
    updates: { th: 'ข่าวสาร', en: 'Updates', ja: '更新情報', ko: '소식', zh: '动态' },
    vote: { th: 'ขอเกม', en: 'Wish', ja: 'リクエスト', ko: '요청', zh: '求汉化' },
    rank: { th: 'อันดับ', en: 'Ranks', ja: 'ランキング', ko: '랭킹', zh: '排行榜' },
    eval: { th: 'ประเมิน', en: 'Review', ja: '評価', ko: '리뷰', zh: '评价' },
    donate: { th: 'สนับสนุน', en: 'Support', ja: '支援', ko: '후원', zh: '支持' },
    dev: { th: 'ผู้พัฒนา', en: 'Creators', ja: '開発者', ko: '개발자', zh: '开发者' },
    quiz: { th: 'มินิเกม', en: 'Quiz', ja: 'ミニゲーム', ko: '퀴즈', zh: '小游戏' },
  };
  return pickLang(lang, map[pageId]);
}

export function getRoleTierLabel(tier: number, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  const map: Record<number, { en: string; ja: string; ko: string; zh: string }> = {
    99: { en: '🌌👑 Admin / BGT Translator', ja: '🌌👑 管理者 / BGT翻訳者', ko: '🌌👑 관리자 / BGT 번역가', zh: '🌌👑 管理员 / BGT 译者' },
    4: { en: '👑 VIP Supporter', ja: '👑 VIPサポーター', ko: '👑 VIP 서포터', zh: '👑 VIP 支持者' },
    3: { en: '💖 VIP Supporter', ja: '💖 VIPサポーター', ko: '💖 VIP 서포터', zh: '💖 VIP 支持者' },
    2: { en: '📜 VIP Supporter', ja: '📜 VIPサポーター', ko: '📜 VIP 서포터', zh: '📜 VIP 支持者' },
    1: { en: '🦴 VIP Supporter', ja: '🦴 VIPサポーター', ko: '🦴 VIP 서포터', zh: '🦴 VIP 支持者' },
    [-1]: { en: '✨ BGT Member', ja: '✨ BGTメンバー', ko: '✨ BGT 멤버', zh: '✨ BGT 成员' },
    0: { en: '✨ BGT Member', ja: '✨ BGTメンバー', ko: '✨ BGT 멤버', zh: '✨ BGT 成员' },
  };
  return map[tier]?.[lang] ?? fallback;
}

export function getRoleShortLabel(tier: number, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  const map: Record<number, { en: string; ja: string; ko: string; zh: string }> = {
    99: { en: 'Admin / Translator', ja: '管理者 / 翻訳者', ko: '관리자 / 번역가', zh: '管理员 / 译者' },
    4: { en: 'VIP Supporter', ja: 'VIPサポーター', ko: 'VIP 서포터', zh: 'VIP 支持者' },
    3: { en: 'VIP Supporter', ja: 'VIPサポーター', ko: 'VIP 서포터', zh: 'VIP 支持者' },
    2: { en: 'VIP Supporter', ja: 'VIPサポーター', ko: 'VIP 서포터', zh: 'VIP 支持者' },
    1: { en: 'VIP Supporter', ja: 'VIPサポーター', ko: 'VIP 서포터', zh: 'VIP 支持者' },
    [-1]: { en: 'BGT Member', ja: 'BGTメンバー', ko: 'BGT 멤버', zh: 'BGT 成员' },
    0: { en: 'BGT Member', ja: 'BGTメンバー', ko: 'BGT 멤버', zh: 'BGT 成员' },
  };
  return map[tier]?.[lang] ?? fallback;
}

const LEVEL_TITLE_MAP: Record<number, { en: string; ja: string; ko: string; zh: string }> = {
  1: { en: '🌱 Apprentice Fox Cub', ja: '🌱 見習い子狐', ko: '🌱 견습 아기 여우', zh: '🌱 见习小狐狸' },
  3: { en: '🍂 Little Forest Explorer', ja: '🍂 小さな森の探検家', ko: '🍂 작은 숲의 탐험가', zh: '🍂 小森林探险家' },
  5: { en: '🐾 Soft-Paw Traveler', ja: '🐾 ふわふわ肉球の旅人', ko: '🐾 보들발바닥 여행자', zh: '🐾 软爪旅人' },
  8: { en: '📖 Rookie Reader', ja: '📖 新米リーダー', ko: '📖 신입 독자', zh: '📖 新手读者' },
  10: { en: '☕ Midnight Barista', ja: '☕ 深夜のバリスタ', ko: '☕ 심야 바리스타', zh: '☕ 深夜咖啡师' },
  15: { en: '🌙 Late-Night Watcher', ja: '🌙 夜更かしの見守り人', ko: '🌙 밤샘 지킴이', zh: '🌙 熬夜守望者' },
  20: { en: '🕯️ Spark of Inspiration', ja: '🕯️ ひらめきの灯火', ko: '🕯️ 영감의 등불', zh: '🕯️ 灵感之火' },
  25: { en: '🪶 Assistant Proofreader', ja: '🪶 校正アシスタント', ko: '🪶 교정 어시스턴트', zh: '🪶 校对助手' },
  30: { en: '⚔️ BGT Volunteer Soldier', ja: '⚔️ BGT義勇兵', ko: '⚔️ BGT 의용병', zh: '⚔️ BGT 志愿兵' },
  35: { en: '🏹 Cheer Archer', ja: '🏹 応援の弓兵', ko: '🏹 응원의 궁수', zh: '🏹 应援弓箭手' },
  40: { en: '🛡️ Knight of Translations', ja: '🛡️ 翻訳の守護騎士', ko: '🛡️ 번역의 수호기사', zh: '🛡️ 翻译守护骑士' },
  45: { en: '⚜️ Honorable Knight', ja: '⚜️ 栄誉の騎士', ko: '⚜️ 명예 기사', zh: '⚜️ 荣誉骑士' },
  50: { en: '🎖️ General of the Heart Army', ja: '🎖️ ハート軍団の将軍', ko: '🎖️ 하트 군단의 장군', zh: '🎖️ 爱心军团将军' },
  60: { en: '🌊 Master of Faith', ja: '🌊 信念の導き手', ko: '🌊 신념의 인도자', zh: '🌊 信念之主' },
  70: { en: '💎 Noble of the Word Temple', ja: '💎 言葉の神殿の貴族', ko: '💎 언어 신전의 귀족', zh: '💎 文字神殿贵族' },
  75: { en: '🔮 Mage of Words', ja: '🔮 言霊の魔導士', ko: '🔮 언령의 마도사', zh: '🔮 言灵魔导士' },
  80: { en: '🌌 Starlight Sage', ja: '🌌 星明かりの賢者', ko: '🌌 별빛의 현자', zh: '🌌 星光贤者' },
  90: { en: '🦅 Guardian of the Eternal Tower', ja: '🦅 永遠の塔の守護者', ko: '🦅 영원한 탑의 수호자', zh: '🦅 永恒之塔守护者' },
  100: { en: '👑 Royalty of Encouragement', ja: '👑 応援の王族', ko: '👑 응원의 왕족', zh: '👑 应援王族' },
  110: { en: '💜 Grand Chancellor', ja: '💜 大宰相', ko: '💜 대재상', zh: '💜 大宰相' },
  120: { en: '🗡️ Amethyst Royal Guard', ja: '🗡️ 紫水晶の近衛兵', ko: '🗡️ 자수정 근위병', zh: '🗡️ 紫水晶禁卫' },
  130: { en: '🌸 Sakura Empress / Emperor', ja: '🌸 桜の女帝 / 皇帝', ko: '🌸 벚꽃의 여제 / 황제', zh: '🌸 樱花女帝 / 皇帝' },
  140: { en: '🎀 Pink Spellcaster', ja: '🎀 桃色の魔導師', ko: '🎀 분홍 마도사', zh: '🎀 粉红魔法师' },
  150: { en: '🏰 Monarch of the Realm', ja: '🏰 王国の君主', ko: '🏰 왕국의 군주', zh: '🏰 王国君主' },
  160: { en: '🌹 Crimson Rose Warlord', ja: '🌹 紅薔薇の武将', ko: '🌹 붉은 장미의 무장', zh: '🌹 红蔷薇武将' },
  170: { en: '🩸 Ruby Sovereign', ja: '🩸 ルビーの覇王', ko: '🩸 루비의 패왕', zh: '🩸 红宝石霸王' },
  185: { en: '🔥 Lord of Heartfire', ja: '🔥 心の炎の主', ko: '🔥 마음의 불꽃 군주', zh: '🔥 心火之主' },
  200: { en: '👑 Golden Emperor', ja: '👑 黄金の皇帝', ko: '👑 황금 황제', zh: '👑 黄金皇帝' },
  225: { en: '☀️ Sovereign of Dawn', ja: '☀️ 暁の大王', ko: '☀️ 여명의 대왕', zh: '☀️ 黎明大王' },
  250: { en: '⚡ Thunder Emperor', ja: '⚡ 雷帝', ko: '⚡ 뇌제', zh: '⚡ 雷帝' },
  275: { en: '🐉 Golden Dragon King', ja: '🐉 黄金竜王', ko: '🐉 황금 용왕', zh: '🐉 黄金龙王' },
  300: { en: '🌟 Starlight Deity', ja: '🌟 星々の守護神', ko: '🌟 별빛의 수호신', zh: '🌟 星光守护神' },
  350: { en: '🌋 Inferno God', ja: '🌋 煉獄の炎神', ko: '🌋 연옥의 화신', zh: '🌋 炼狱炎神' },
  400: { en: '☄️ Meteor Archdeity', ja: '☄️ 流星の大神', ko: '☄️ 유성의 대신', zh: '☄️ 流星大神' },
  450: { en: '🔱 Lord of Ancient Legends', ja: '🔱 古の伝説の主', ko: '🔱 고대 전설의 주인', zh: '🔱 古老传说之主' },
  500: { en: '🌌 Galaxy Creator', ja: '🌌 銀河を創る神', ko: '🌌 은하의 창조신', zh: '🌌 银河创世神' },
  600: { en: '🏆 King of the Cosmos', ja: '🏆 宇宙の王者', ko: '🏆 우주의 왕자', zh: '🏆 宇宙之王' },
  700: { en: '🌀 Dimension Commander', ja: '🌀 次元の統率者', ko: '🌀 차원의 지휘관', zh: '🌀 次元指挥官' },
  800: { en: '🪐 Multiverse Sovereign', ja: '🪐 多元宇宙の支配者', ko: '🪐 다중우주의 지배자', zh: '🪐 多元宇宙支配者' },
  900: { en: '🌠 Eternal Archon', ja: '🌠 永遠の最高神', ko: '🌠 영원의 최고신', zh: '🌠 永恒执政官' },
  1000: { en: '✨ Lawmaker of the Universe', ja: '✨ 宇宙の理を紡ぐ者', ko: '✨ 우주 법칙의 창조자', zh: '✨ 宇宙法则缔造者' },
  1250: { en: '🌈 Spirit of Rainbow Light', ja: '🌈 虹光の精霊', ko: '🌈 무지개빛 정령', zh: '🌈 虹光精灵' },
  1500: { en: '♾️ Timeless Being', ja: '♾️ 時を超越せし者', ko: '♾️ 시간을 초월한 존재', zh: '♾️ 超越时间之人' },
  1750: { en: '👁️ Watcher of All Things', ja: '👁️ 万象を見通す者', ko: '👁️ 만상을 꿰뚫어 보는 자', zh: '👁️ 万象观测者' },
  2000: { en: '👑🔥 Supreme God of BGT', ja: '👑🔥 BGTの最高神', ko: '👑🔥 BGT의 최고신', zh: '👑🔥 BGT 至高神' },
};

export function getLocalizedLevelTitle(minLv: number, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  return LEVEL_TITLE_MAP[minLv]?.[lang] ?? fallback;
}

export function getLocalizedTitleByThai(thTitle: string, minLv: number, lang: SiteLang): string {
  if (lang === 'th') return thTitle;
  if (!thTitle) return getLocalizedLevelTitle(minLv, thTitle, lang);
  const communityMap: Record<string, { en: string; ja: string; ko: string; zh: string }> = {
    '✨ สมาชิก BGT': { en: '✨ BGT Member', ja: '✨ BGTメンバー', ko: '✨ BGT 멤버', zh: '✨ BGT 成员' },
    '📖 นักอ่านเกมแปลไทย': { en: '📖 Thai Game Reader', ja: '📖 タイ語ゲーム読者', ko: '📖 태국어 게임 독자', zh: '📖 泰语游戏读者' },
    '🦊 ลูกจิ้งจอก BGT': { en: '🦊 BGT Fox Cub', ja: '🦊 BGT子狐', ko: '🦊 BGT 아기 여우', zh: '🦊 BGT 小狐狸' },
    '💖 ผู้สนับสนุน BGT': { en: '💖 BGT Supporter', ja: '💖 BGTサポーター', ko: '💖 BGT 서포터', zh: '💖 BGT 支持者' },
    '👑 ผู้พิทักษ์ VIP': { en: '👑 VIP Guardian', ja: '👑 VIPガーディアン', ko: '👑 VIP 가디언', zh: '👑 VIP 守护者' },
    '🌟 ผู้ร่วมจารึกทองคำ': { en: '🌟 Golden Patron', ja: '🌟 ゴールド支援者', ko: '🌟 골든 후원자', zh: '🌟 黄金赞助者' },
    '✍️ นักแปล BGT': { en: '✍️ BGT Translator', ja: '✍️ BGT翻訳者', ko: '✍️ BGT 번역가', zh: '✍️ BGT 译者' },
    '🌌👑 ผู้สร้างจักรวาล BGT': { en: '🌌👑 BGT Creator', ja: '🌌👑 BGTクリエイター', ko: '🌌👑 BGT 크리에이터', zh: '🌌👑 BGT 创作者' },
  };
  if (communityMap[thTitle]) return communityMap[thTitle][lang];
  if (thTitle.includes('บัญชีที่ถูกลบ') || thTitle.includes('[666]') || thTitle.includes('ผู้ต้องคำสาป')) {
    return pickLang(lang, {
      th: thTitle,
      en: '∅ [666] Deleted Account',
      ja: '∅ [666] 削除されたアカウント',
      ko: '∅ [666] 삭제된 계정',
      zh: '∅ [666] 已注销账号',
    });
  }
  if (thTitle.includes('ARCHIVE #000') || thTitle.includes('ผู้เฝ้าดูรอยร้าว') || thTitle.includes('ราชาคำสาป')) {
    return pickLang(lang, {
      th: thTitle,
      en: '▓▒░ ARCHIVE #000 • Rift Watcher',
      ja: '▓▒░ ARCHIVE #000 • 亀裂の観測者',
      ko: '▓▒░ ARCHIVE #000 • 균열의 감시자',
      zh: '▓▒░ ARCHIVE #000 • 裂隙观测者',
    });
  }
  if (thTitle.includes('แฟนตัวยงอันดับ 1')) return pickLang(lang, { th: thTitle, en: '🏆 #1 BGT Superfan', ja: '🏆 BGTガチ勢 #1', ko: '🏆 BGT 1위 찐팬', zh: '🏆 BGT 头号粉丝 #1' });
  if (thTitle.includes('แฟนตัวยงอันดับ 2')) return pickLang(lang, { th: thTitle, en: '🥈 #2 BGT Superfan', ja: '🥈 BGTガチ勢 #2', ko: '🥈 BGT 2위 찐팬', zh: '🥈 BGT 资深粉丝 #2' });
  if (thTitle.includes('แฟนตัวยงอันดับ 3')) return pickLang(lang, { th: thTitle, en: '🥉 #3 BGT Superfan', ja: '🥉 BGTガチ勢 #3', ko: '🥉 BGT 3위 찐팬', zh: '🥉 BGT 资深粉丝 #3' });
  return LEVEL_TITLE_MAP[minLv]?.[lang] ?? thTitle;
}

const ACH_MAP: Record<string, { titleEn: string; descEn: string; titleJa: string; descJa: string; titleKo: string; descKo: string; titleZh: string; descZh: string }> = {
  first_checkin: { titleEn: 'First Step Home', descEn: 'Check in for 1 day', titleJa: 'BGTへの第一歩', descJa: '1日チェックインを達成', titleKo: 'BGT에서의 첫걸음', descKo: '1일 출석 체크 달성', titleZh: '初入 BGT', descZh: '完成 1 天签到' },
  streak_7: { titleEn: '7-Day Devotee', descEn: 'Check in for 7 total days', titleJa: '7日間の常連', descJa: '累計7日チェックインを達成', titleKo: '7일 개근 팬', descKo: '누적 7일 출석 체크 달성', titleZh: '七日忠实粉丝', descZh: '累计签到 7 天' },
  streak_30: { titleEn: '30-Day Guardian Legend', descEn: 'Check in for 30 total days', titleJa: '30日の伝説', descJa: '累計30日チェックインを達成', titleKo: '30일의 수호 전설', descKo: '누적 30일 출석 체크 달성', titleZh: '30 日守护传说', descZh: '累计签到 30 天' },
  lv_20: { titleEn: 'Spark of Inspiration', descEn: 'Reach Lv.20 via hearts', titleJa: 'ひらめきの灯火', descJa: 'ハートでLv.20に到達', titleKo: '영감의 등불', descKo: '하트로 Lv.20 달성', titleZh: '灵感之火', descZh: '通过点赞达到 Lv.20' },
  lv_50: { titleEn: 'Heart Army General', descEn: 'Reach Lv.50 via hearts', titleJa: 'ハート軍団の将軍', descJa: 'ハートでLv.50に到達', titleKo: '하트 군단의 장군', descKo: '하트로 Lv.50 달성', titleZh: '爱心军团将军', descZh: '通过点赞达到 Lv.50' },
  lv_100: { titleEn: 'Royalty of Encouragement', descEn: 'Reach Lv.100 via hearts', titleJa: '応援の王族', descJa: 'ハートでLv.100に到達', titleKo: '응원의 왕족', descKo: '하트로 Lv.100 달성', titleZh: '应援王族', descZh: '通过点赞达到 Lv.100' },
  softcap_farmer: { titleEn: 'Finger-Lock Farmer', descEn: 'Hit daily heart farm soft cap (2,000+)', titleJa: '限界突破ファーマー', descJa: '1日のハート獲得上限(2,000+)に到達', titleKo: '손가락 마비 파머', descKo: '일일 하트 획득 상한(2,000+) 달성', titleZh: '手速狂人', descZh: '达到每日点赞软上限 (2,000+)' },
  first_eval: { titleEn: 'First-Time Critic', descEn: 'Submit your first translation review', titleJa: '新人レビューアー', descJa: '初めて翻訳レビューを送信', titleKo: '신입 비평가', descKo: '첫 번역 리뷰 제출', titleZh: '新手评价家', descZh: '提交你的第一份翻译评价' },
  first_vote: { titleEn: 'Voice for Favorite Games', descEn: 'Spend BGT Crystals to vote on a game', titleJa: '推しゲームへの一票', descJa: 'BGTクリスタルでゲームに投票', titleKo: '최애 게임에 한 표', descKo: 'BGT 크리스탈로 게임 투표', titleZh: '为心爱游戏发声', descZh: '使用 BGT 水晶为游戏投票' },
  wish_maker: { titleEn: 'Translation Hunter', descEn: 'Request a game on the Wish Board', titleJa: '翻訳ハンター', descJa: 'リクエストボードにゲームを投稿', titleKo: '번역 헌터', descKo: '요청 게시판에 게임 제안', titleZh: '汉化猎人', descZh: '在求汉化板上提交游戏请求' },
  dev_supporter: { titleEn: 'Creator Cheerleader', descEn: 'Send hearts or comment for an original creator', titleJa: '開発者の応援団', descJa: '開発者にハートやコメントを送る', titleKo: '개발자 응원단', descKo: '원작 개발자에게 하트나 댓글 전송', titleZh: '开发者应援团', descZh: '为原作开发者点赞或留言' },
  over_quota_vote: { titleEn: 'Dedicated Voter', descEn: 'Vote past the regular daily quota (6+)', titleJa: '本気の投票者', descJa: '1日に通常枠を超えて投票(6回以上)', titleKo: '진심 투표러', descKo: '일일 기본 할당량을 초과해 투표(6회 이상)', titleZh: '热情投票者', descZh: '单日投票超过常规额度 (6+)' },
  event_loykrathong: { titleEn: 'Loy Krathong 2026', descEn: 'Join the Loy Krathong 2026 event', titleJa: 'ロイクラトン2026', descJa: 'ロイクラトン2026イベントに参加', titleKo: '로이 끄라통 2026', descKo: '로이 끄라통 2026 이벤트 참여', titleZh: '2026 水灯节', descZh: '参加 2026 水灯节活动' },
  event_xmas: { titleEn: 'BGT Santa 2026', descEn: 'Join the Christmas 2026 event', titleJa: 'BGTサンタ2026', descJa: 'クリスマス2026イベントに参加', titleKo: 'BGT 산타 2026', descKo: '크리스마스 2026 이벤트 참여', titleZh: '2026 BGT 圣诞老人', descZh: '参加 2026 圣诞活动' },
  vip_patron: { titleEn: 'Guardian of BGT', descEn: 'Support the translation team or creators', titleJa: 'BGTの守護者', descJa: '翻訳チームや開発者を支援', titleKo: 'BGT의 수호자', descKo: '번역팀 또는 원작 개발자 후원', titleZh: 'BGT 守护者', descZh: '支持翻译团队或原作开发者' },
  ws_craft_10: { titleEn: 'Hardworking Elf', descEn: 'Craft and share 10 Christmas gifts', titleJa: '働き者のエルフ', descJa: 'クリスマスギフトを10個作成して配布', titleKo: '성실한 엘프', descKo: '크리스마스 선물 10개 제작 및 배포', titleZh: '勤劳小精灵', descZh: '制作并分享 10 份圣诞礼物' },
  ws_craft_100: { titleEn: 'Workshop Manager', descEn: 'Craft and share 100 Christmas gifts', titleJa: '工房マネージャー', descJa: 'クリスマスギフトを100個作成して配布', titleKo: '선물 공방 매니저', descKo: '크리스마스 선물 100개 제작 및 배포', titleZh: '工坊经理', descZh: '制作并分享 100 份圣诞礼物' },
  ws_max_speed: { titleEn: '3-Second Hands!', descEn: 'Upgrade workshop craft time down to 3s (Lv.25)', titleJa: '神速の3秒クラフト！', descJa: '工房の作成時間を最短3秒(Lv.25)に強化', titleKo: '3초 컷 신의 손!', descKo: '공방 제작 시간을 최소 3초(Lv.25)까지 강화', titleZh: '神速三秒手！', descZh: '将工坊制作时间升至最短 3 秒 (Lv.25)' },
  ws_hit_epic: { titleEn: 'Lucky Crystal Box', descEn: 'Roll an EPIC gift box (+400 💠)', titleJa: '幸運のクリスタル箱', descJa: 'EPICギフトボックス(+400 💠)を獲得', titleKo: '행운의 크리스탈 상자', descKo: 'EPIC 선물 상자(+400 💠) 획득', titleZh: '幸运水晶箱', descZh: '抽中 EPIC 礼盒 (+400 💠)' },
  ws_hit_leg: { titleEn: 'Golden Santa Blessing', descEn: 'Roll a LEGENDARY gift box (+2,000 💠)', titleJa: '黄金サンタの祝福', descJa: 'LEGENDARYギフトボックス(+2,000 💠)を獲得', titleKo: '황금 산타의 축복', descKo: 'LEGENDARY 선물 상자(+2,000 💠) 획득', titleZh: '黄金圣诞祝福', descZh: '抽中 LEGENDARY 礼盒 (+2,000 💠)' },
  ws_hit_myth: { titleEn: '0.01% Miracle (MYTHIC)', descEn: 'Roll the 0.01% Cosmic Gold box (+10,000 💠)!', titleJa: '0.01%の奇跡 (MYTHIC)', descJa: '0.01%の宇宙黄金箱(+10,000 💠)を獲得！', titleKo: '0.01%의 기적 (MYTHIC)', descKo: '0.01% 확률 우주 황금 상자(+10,000 💠) 획득!', titleZh: '0.01% 奇迹 (MYTHIC)', descZh: '抽中 0.01% 宇宙黄金礼盒 (+10,000 💠)！' },
  secret_curse_1: { titleEn: 'Deleted Account [666]', descEn: 'Discover the Archive #000 signal anomaly', titleJa: '削除されたアカウント [666]', descJa: 'アーカイブ#000の異常信号を発見', titleKo: '삭제된 계정 [666]', descKo: '아카이브 #000의 이상 신호 발견', titleZh: '已注销账号 [666]', descZh: '发现档案 #000 的异常信号' },
  secret_reload_5: { titleEn: "Reloading Won't Erase It", descEn: 'Reload more than 5 times until Archive #000 leaks', titleJa: '更新しても消えない…', descJa: '5回以上リロードしてアーカイブ#000を流出させる', titleKo: '새로고침해도 지워지지 않아…', descKo: '5회 이상 새로고침해 아카이브 #000 유출', titleZh: '刷新也抹不掉…', descZh: '刷新超过 5 次直至档案 #000 泄露' },
  secret_curse_king: { titleEn: 'Archive #000 Sealer', descEn: 'Solve and seal ARCHIVE #000', titleJa: 'アーカイブ#000の封印者', descJa: 'ARCHIVE #000の謎を解き封印する', titleKo: '아카이브 #000 봉인자', descKo: 'ARCHIVE #000의 수수께끼를 풀고 봉인', titleZh: '档案 #000 封印者', descZh: '解开并封印 ARCHIVE #000' },
};

export function getAchievementText(
  id: string,
  fallbackTitle: string,
  fallbackDesc: string,
  lang: SiteLang
): { title: string; desc: string } {
  if (lang === 'th') return { title: fallbackTitle, desc: fallbackDesc };
  const entry = ACH_MAP[id];
  if (!entry) return { title: fallbackTitle, desc: fallbackDesc };
  if (lang === 'en') return { title: entry.titleEn, desc: entry.descEn };
  if (lang === 'ko') return { title: entry.titleKo, desc: entry.descKo };
  if (lang === 'zh') return { title: entry.titleZh, desc: entry.descZh };
  return { title: entry.titleJa, desc: entry.descJa };
}

const DECO_MAP: Record<string, { nameEn: string; reqEn: string; nameJa: string; reqJa: string; nameKo: string; reqKo: string; nameZh: string; reqZh: string }> = {
  none: { nameEn: 'No Frame', reqEn: 'BGT Member (Free)', nameJa: 'フレームなし', reqJa: 'BGTメンバー（無料）', nameKo: '프레임 없음', reqKo: 'BGT 멤버 (무료)', nameZh: '无头像框', reqZh: 'BGT 成员（免费）' },
  fox_ears: { nameEn: '🦊 BGT Fox Ears', reqEn: 'BGT Member (Free)', nameJa: '🦊 BGTキツネ耳', reqJa: 'BGTメンバー（無料）', nameKo: '🦊 BGT 여우귀', reqKo: 'BGT 멤버 (무료)', nameZh: '🦊 BGT 狐狸耳', reqZh: 'BGT 成员（免费）' },
  sakura: { nameEn: '🌸 Sakura Petals', reqEn: 'BGT Member (Free)', nameJa: '🌸 桜の花びら', reqJa: 'BGTメンバー（無料）', nameKo: '🌸 벚꽃잎', reqKo: 'BGT 멤버 (무료)', nameZh: '🌸 樱花花瓣', reqZh: 'BGT 成员（免费）' },
  xmas: { nameEn: '🎄 Xmas Wreath', reqEn: 'BGT Member (Free)', nameJa: '🎄 クリスマスリース', reqJa: 'BGTメンバー（無料）', nameKo: '🎄 크리스마스 리스', reqKo: 'BGT 멤버 (무료)', nameZh: '🎄 圣诞花环', reqZh: 'BGT 成员（免费）' },
  cyber: { nameEn: '⚡ Cyber Neon', reqEn: 'BGT Member (Free)', nameJa: '⚡ サイバーネオン', reqJa: 'BGTメンバー（無料）', nameKo: '⚡ 사이버 네온', reqKo: 'BGT 멤버 (무료)', nameZh: '⚡ 赛博霓虹', reqZh: 'BGT 成员（免费）' },
  fire: { nameEn: '🔥 Crimson Flame', reqEn: 'BGT Member (Free)', nameJa: '🔥 紅蓮の炎', reqJa: 'BGTメンバー（無料）', nameKo: '🔥 진홍빛 불꽃', reqKo: 'BGT 멤버 (무료)', nameZh: '🔥 绯红烈焰', reqZh: 'BGT 成员（免费）' },
  celestial: { nameEn: '👑 VIP Guardian Crown', reqEn: 'Supporter / VIP', nameJa: '👑 VIP守護の王冠', reqJa: 'サポーター / VIP', nameKo: '👑 VIP 수호 왕관', reqKo: '서포터 / VIP', nameZh: '👑 VIP 守护王冠', reqZh: '支持者 / VIP' },
  ac_frame_3: { nameEn: '💎 Obsidian Gold Ring', reqEn: 'Supporter / VIP', nameJa: '💎 黒曜金リング', reqJa: 'サポーター / VIP', nameKo: '💎 흑요석 골드 링', reqKo: '서포터 / VIP', nameZh: '💎 黑曜金环', reqZh: '支持者 / VIP' },
  krathong_supreme: { nameEn: '🪷✨ VIP Golden Lotus', reqEn: 'Supporter / VIP', nameJa: '🪷✨ VIP黄金の蓮', reqJa: 'サポーター / VIP', nameKo: '🪷✨ VIP 황금 연꽃', reqKo: '서포터 / VIP', nameZh: '🪷✨ VIP 金莲', reqZh: '支持者 / VIP' },
  admin_cosmic: { nameEn: '🌌👑 Cosmic Emperor BGT', reqEn: 'Admin / Translator', nameJa: '🌌👑 BGT宇宙皇帝', reqJa: '管理者 / 翻訳者', nameKo: '🌌👑 BGT 우주 황제', reqKo: '관리자 / 번역가', nameZh: '🌌👑 BGT 宇宙皇帝', reqZh: '管理员 / 译者' },
  admin_fox_cyber: { nameEn: '🦊🔥 BGT Cyber Fox Ears', reqEn: 'Admin / Translator', nameJa: '🦊🔥 BGTサイバー狐耳', reqJa: '管理者 / 翻訳者', nameKo: '🦊🔥 BGT 사이버 여우귀', reqKo: '관리자 / 번역가', nameZh: '🦊🔥 BGT 赛博狐耳', reqZh: '管理员 / 译者' },
};

export function getDecorationText(
  id: string,
  fallbackName: string,
  fallbackReq: string,
  lang: SiteLang
): { name: string; req: string } {
  if (lang === 'th') return { name: fallbackName, req: fallbackReq };
  const entry = DECO_MAP[id];
  if (!entry) return { name: fallbackName, req: fallbackReq };
  if (lang === 'en') return { name: entry.nameEn, req: entry.reqEn };
  if (lang === 'ko') return { name: entry.nameKo, req: entry.reqKo };
  if (lang === 'zh') return { name: entry.nameZh, req: entry.reqZh };
  return { name: entry.nameJa, req: entry.reqJa };
}

export function getProfileBgLabel(id: string, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  const map: Record<string, { en: string; ja: string; ko: string; zh: string }> = {
    none: { en: 'BGT Standard', ja: 'BGT標準', ko: 'BGT 기본', zh: 'BGT 默认' },
    xmas_frost: { en: '❄️ Xmas Frost', ja: '❄️ クリスマス霜', ko: '❄️ 크리스마스 서리', zh: '❄️ 圣诞冰霜' },
    forest_mint: { en: '🌲 Emerald Forest', ja: '🌲 エメラルドの森', ko: '🌲 에메랄드 숲', zh: '🌲 翡翠森林' },
    sunset_fox: { en: '🦊 Sunset Fox', ja: '🦊 夕暮れの狐', ko: '🦊 노을빛 여우', zh: '🦊 晚霞狐影' },
    sakura_night: { en: '🌸 Sakura Night', ja: '🌸 夜桜', ko: '🌸 벚꽃의 밤', zh: '🌸 樱花之夜' },
    crimson_exe: { en: '▓▒░ Lost Signal #000', ja: '▓▒░ 信号喪失 #000', ko: '▓▒░ 신호 유실 #000', zh: '▓▒░ 信号丢失 #000' },
  };
  return map[id]?.[lang] ?? fallback;
}

export function getProjectStatusLabel(status: ProjectStatus, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  const map: Record<ProjectStatus, { en: string; ja: string; ko: string; zh: string }> = {
    translating: { en: 'Translating', ja: '翻訳中', ko: '번역 중', zh: '翻译中' },
    updating: { en: 'Updating', ja: '更新中', ko: '업데이트 중', zh: '更新中' },
    qc: { en: 'QC / Editing', ja: '校正 / QC', ko: '교정 / QC', zh: '校对 / 润色' },
    testing: { en: 'Testing', ja: 'テスト中', ko: '테스트 중', zh: '测试中' },
    paused: { en: 'Paused', ja: '一時停止', ko: '일시중지', zh: '已暂停' },
    completed: { en: 'Completed', ja: '完了', ko: '완료', zh: '已完成' },
    released: { en: 'Released', ja: '公開済み', ko: '공개됨', zh: '已发布' },
    updated: { en: 'Updated', ja: '更新済み', ko: '업데이트됨', zh: '已更新' },
  };
  return map[status]?.[lang] ?? fallback;
}

export function getCapsuleName(id: string, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  const map: Record<string, { en: string; ja: string; ko: string; zh: string }> = {
    jackpot: { en: 'Cosmic JACKPOT Ball', ja: '宇宙JACKPOTボール', ko: '우주 JACKPOT 볼', zh: '宇宙大奖扭蛋' },
    ssr: { en: 'Golden SSR Ball', ja: '黄金SSRボール', ko: '황금 SSR 볼', zh: '黄金 SSR 扭蛋' },
    sr: { en: 'Amethyst SR Ball', ja: '紫水晶SRボール', ko: '자수정 SR 볼', zh: '紫水晶 SR 扭蛋' },
    r_plus: { en: 'Crystal R+ Ball', ja: 'クリスタルR+ボール', ko: '크리스탈 R+ 볼', zh: '水晶 R+ 扭蛋' },
    r: { en: 'Emerald R Ball', ja: 'エメラルドRボール', ko: '에메랄드 R 볼', zh: '翡翠 R 扭蛋' },
    n_60: { en: '60% Refund Ball', ja: '60%還元ボール', ko: '60% 환급 볼', zh: '60% 返还扭蛋' },
    n_30: { en: '30% Refund Ball', ja: '30%還元ボール', ko: '30% 환급 볼', zh: '30% 返还扭蛋' },
    salt: { en: 'Salt Dust Ball', ja: '塩ボール (ハズレ)', ko: '소금 가루 볼 (꽝)', zh: '谢谢惠顾扭蛋' },
  };
  return map[id]?.[lang] ?? fallback;
}

export function getEvalTierLocalized(
  totalScore: number,
  fallback: { label: string; message: string },
  lang: SiteLang
): { label: string; message: string } {
  if (lang === 'th') return fallback;
  if (totalScore >= 18) {
    return pickLang(lang, {
      th: fallback,
      en: { label: 'Masterpiece', message: 'Thank you so much! Your feedback keeps our team smiling and translating!' },
      ja: { label: '最高評価', message: 'ありがとうございます！温かい評価が翻訳チームの励みになります！' },
      ko: { label: '최고 평가', message: '정말 감사합니다! 따뜻한 평가가 번역팀에게 큰 힘이 됩니다!' },
      zh: { label: '极佳', message: '非常感谢！您的好评是我们团队继续翻译的最大动力！' },
    });
  }
  if (totalScore >= 14) {
    return pickLang(lang, {
      th: fallback,
      en: { label: 'Great', message: 'Glad you enjoyed it! We will keep polishing even further.' },
      ja: { label: '高評価', message: '楽しんでいただけて嬉しいです！さらに品質を磨いていきます。' },
      ko: { label: '좋음', message: '즐겁게 플레이해 주셔서 기쁩니다! 앞으로도 더 다듬어 나가겠습니다.' },
      zh: { label: '很棒', message: '很高兴您喜欢！我们会继续打磨翻译品质。' },
    });
  }
  if (totalScore >= 10) {
    return pickLang(lang, {
      th: fallback,
      en: { label: 'Good', message: 'Thanks for the honest review! Tell us anything we should improve.' },
      ja: { label: '普通', message: '率直なご意見をありがとうございます。改善点があればぜひ教えてください。' },
      ko: { label: '보통', message: '솔직한 리뷰 감사합니다! 개선할 점이 있다면 편하게 알려주세요.' },
      zh: { label: '不错', message: '感谢您的真实反馈！如有需要改进的地方欢迎告诉我们。' },
    });
  }
  return pickLang(lang, {
    th: fallback,
    en: { label: 'Needs Polish', message: 'Please share specific typos or issues so we can fix them promptly.' },
    ja: { label: '要改善', message: '誤字や不具合の箇所を教えていただければ、速やかに修正いたします。' },
    ko: { label: '개선 필요', message: '오타나 오류 부분을 알려주시면 빠르게 수정하겠습니다.' },
    zh: { label: '待改进', message: '请告知具体的错字或问题，我们会尽快修正。' },
  });
}

export function getWorkshopRankLocalized(exp: number, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  if (exp >= 500) return pickLang(lang, { th: fallback, en: '🎅 Legendary Head Santa', ja: '🎅 伝説の大サンタ', ko: '🎅 전설의 대산타', zh: '🎅 传奇大圣诞老人' });
  if (exp >= 300) return pickLang(lang, { th: fallback, en: '🏭 Master Toymaker', ja: '🏭 伝説の工房長', ko: '🏭 전설의 공방장', zh: '🏭 传奇工坊长' });
  if (exp >= 150) return pickLang(lang, { th: fallback, en: '🎁 Senior Gift Wrapper', ja: '🎁 熟練ラッピング職人', ko: '🎁 숙련 선물 포장 장인', zh: '🎁 资深包装师' });
  if (exp >= 60) return pickLang(lang, { th: fallback, en: '🧝 Swift Workshop Elf', ja: '🧝 敏腕エルフ職人', ko: '🧝 민첩한 공방 엘프', zh: '🧝 敏捷工坊精灵' });
  return pickLang(lang, { th: fallback, en: '🎀 Apprentice Elf', ja: '🎀 見習いエルフ', ko: '🎀 견습 엘프', zh: '🎀 见习小精灵' });
}

export function getVoteTierLocalized(votesToday: number, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  if (votesToday < 5) return pickLang(lang, { th: fallback, en: 'Standard Rate', ja: '通常レート', ko: '기본 요율', zh: '常规档位' });
  if (votesToday < 10) return pickLang(lang, { th: fallback, en: 'Tier 2 Rate', ja: 'ティア2', ko: '2단계 요율', zh: '2 档倍率' });
  if (votesToday < 20) return pickLang(lang, { th: fallback, en: 'Tier 3 Rate', ja: 'ティア3', ko: '3단계 요율', zh: '3 档倍率' });
  return pickLang(lang, { th: fallback, en: 'Over-Quota Rate', ja: '超過レート', ko: '할당량 초과 요율', zh: '超额倍率' });
}

export function getThaiModHubText(
  hub: { title: string; subtitle: string; description: string },
  lang: SiteLang
): { title: string; subtitle: string; description: string } {
  const normalizedDesc = hub.description.replace(
    /ทั้งบน\s*Windows\s*และ\s*Android\s*\/\s*iOS/g,
    'ทั้งบน Windows, macOS, Linux และ Android'
  );
  if (lang === 'th') {
    return normalizedDesc === hub.description ? hub : { ...hub, description: normalizedDesc };
  }
  const isDefaultSub = hub.subtitle.includes('ตัวโหลดเกมแปลไทยอัตโนมัติ');
  const isDefaultDesc = normalizedDesc.includes('รวมทุกเกมแปลไทยฟรีไว้ในที่เดียว');
  return {
    title: hub.title,
    subtitle: isDefaultSub
      ? pickLang(lang, {
          th: hub.subtitle,
          en: 'Automatic Thai Game Mod Installer (PC & Mobile)',
          ja: 'タイ語ゲームMod自動インストーラー (PC・モバイル対応)',
          ko: '태국어 게임 모드 자동 설치기 (PC · 모바일)',
          zh: '泰语游戏补丁自动安装器 (PC · 移动端)',
        })
      : hub.subtitle,
    description: isDefaultDesc
      ? pickLang(lang, {
          th: normalizedDesc,
          en: 'All free Thai-translated games in one place. Automatically install and update Thai patches on Windows, macOS, Linux, and Android—no manual downloads required.',
          ja: '無料のタイ語翻訳ゲームをひとつに集約。Windows・macOS・Linux・Androidでパッチを自動インストール＆更新できるため、個別に探す手間はもう不要です。',
          ko: '모든 무료 태국어 번역 게임을 한곳에 모았습니다. Windows, macOS, Linux, Android에서 태국어 패치를 자동으로 설치하고 업데이트하세요.',
          zh: '一站式汇总所有免费泰语汉化游戏。支持在 Windows、macOS、Linux 和 Android 上自动安装与更新泰语补丁，无需手动下载解压。',
        })
      : normalizedDesc,
  };
}

export function getQuizDifficultyLabel(diff: QuizDifficulty, lang: SiteLang): string {
  const map: Record<QuizDifficulty, { th: string; en: string; ja: string; ko: string; zh: string }> = {
    easy: { th: 'ง่าย', en: 'Easy', ja: 'かんたん', ko: '쉬움', zh: '简单' },
    medium: { th: 'ปานกลาง', en: 'Medium', ja: 'ふつう', ko: '보통', zh: '中等' },
    hard: { th: 'ยาก', en: 'Hard', ja: 'むずかしい', ko: '어려움', zh: '困难' },
  };
  return pickLang(lang, map[diff]);
}

export function getQuizDifficultyDesc(diff: QuizDifficulty, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  const map: Record<QuizDifficulty, { en: string; ja: string; ko: string; zh: string }> = {
    easy: {
      en: 'Full silhouette / wider reveal grid & longer audio snippet',
      ja: 'フルシルエット・広いオープン枠・長めの音声サンプル',
      ko: '전체 실루엣 / 넓은 공개 영역 & 긴 오디오 샘플',
      zh: '完整剪影 / 更大揭晓区域与更长音频片段',
    },
    medium: {
      en: 'Balanced reveal grid, partial silhouette & standard timer',
      ja: 'バランスの取れた表示枠・一部シルエット・標準タイマー',
      ko: '균형 잡힌 공개 영역, 일부 실루엣 & 기본 타이머',
      zh: '均衡揭晓区域、局部剪影与标准倒计时',
    },
    hard: {
      en: 'Full mystery cover, short audio clip & tight countdown',
      ja: '完全ミステリー枠・短い音声クリップ・短い制限時間',
      ko: '완전 미스터리 가림, 짧은 오디오 & 촉박한 제한 시간',
      zh: '全遮罩挑战、极短音频片段与紧凑倒计时',
    },
  };
  return map[diff]?.[lang] ?? fallback;
}

export function getQuizReportReasonLabel(reason: QuizReportReason, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  const map: Record<QuizReportReason, { en: string; ja: string; ko: string; zh: string }> = {
    broken_image: { en: 'Image failed to load / blank', ja: '画像が表示されない / 破損', ko: '이미지 로드 실패 / 빈 화면', zh: '图片加载失败 / 空白' },
    silent_audio: { en: 'Audio missing / too quiet', ja: '音声が流れない / 小さすぎる', ko: '오디오 없음 / 소리 너무 작음', zh: '没有声音 / 音量过小' },
    wrong_answer: { en: 'Wrong answer / typo in choices', ja: '正解が誤り / 選択肢の誤字', ko: '정답 오류 / 보기 오타', zh: '答案错误 / 选项错别字' },
    other: { en: 'Other issue', ja: 'その他の不具合', ko: '기타 오류', zh: '其他问题' },
  };
  return map[reason]?.[lang] ?? fallback;
}

export function getQuizPowerUpText(
  type: QuizPowerUpType,
  fallbackName: string,
  fallbackDesc: string,
  lang: SiteLang
): { name: string; desc: string } {
  if (lang === 'th') return { name: fallbackName, desc: fallbackDesc };
  const map: Record<
    QuizPowerUpType,
    { nameEn: string; descEn: string; nameJa: string; descJa: string; nameKo: string; descKo: string; nameZh: string; descZh: string }
  > = {
    cut: {
      nameEn: 'Cut Wrong Choice',
      descEn: 'Removes 1 wrong option (no penalty)',
      nameJa: '不正解を1つ消す',
      descJa: '間違いの選択肢を1つ除外（減点なし）',
      nameKo: '오답 1개 제거',
      descKo: '오답 선택지 1개를 제거합니다 (감점 없음)',
      nameZh: '排除错误选项',
      descZh: '移除 1 个错误选项（不扣分）',
    },
    reveal: {
      nameEn: 'Extra Reveal',
      descEn: 'Opens extra tiles / extends audio (no penalty)',
      nameJa: '追加オープン',
      descJa: '追加パネル表示 / 音声延長（減点なし）',
      nameKo: '추가 공개',
      descKo: '추가 타일 공개 / 오디오 연장 (감점 없음)',
      nameZh: '额外提示',
      descZh: '翻开更多方块 / 延长音频（不扣分）',
    },
    freeze: {
      nameEn: 'Time Freeze',
      descEn: 'Pauses timer & score decay for 8s',
      nameJa: '時間停止',
      descJa: '8秒間タイマーと減点を停止',
      nameKo: '시간 정지',
      descKo: '8초 동안 타이머와 점수 감소 정지',
      nameZh: '时间冻结',
      descZh: '暂停倒计时与扣分 8 秒',
    },
  };
  const m = map[type];
  if (lang === 'en') return { name: m.nameEn, desc: m.descEn };
  if (lang === 'ko') return { name: m.nameKo, desc: m.descKo };
  if (lang === 'zh') return { name: m.nameZh, desc: m.descZh };
  return { name: m.nameJa, desc: m.descJa };
}

export function getProtoScriptLocalized(
  page: PageId,
  fallback: { role: string; lines: string[] },
  lang: SiteLang
): { role: string; lines: string[] } {
  if (lang === 'th') return fallback;
  const map: Record<
    PageId,
    { roleEn: string; linesEn: string[]; roleJa: string; linesJa: string[]; roleKo: string; linesKo: string[]; roleZh: string; linesZh: string[] }
  > = {
    home: {
      roleEn: 'Home Guide',
      linesEn: [
        'Welcome to BGT! Scroll down to check in daily and tap hearts to collect 💠 BGT Crystals~',
        'Check out our free Thai-translated games on itch.io and support the community!',
        'Look at the Top 3 Podium below—who will take the #1 crown? 🤖✨',
        'Go ahead and poke me... just not too fast or my cooling fan will spin up! 💙',
        'The more 💠 Crystals you spend boosting games, the higher you climb on the ranks! 🔥🤖',
      ],
      roleJa: 'ホーム案内',
      linesJa: [
        'BGTへようこそ！下の毎日チェックインとハート応援で💠クリスタルを集めよう〜',
        '無料のタイ語翻訳ゲームはitch.ioで公開中です。ぜひ遊んでみてくださいね！',
        '下のTop3表彰台もチェック！今月の1位は誰かな？🤖✨',
        'つついてもいいけど…連打しすぎると冷却ファンが回っちゃうよ！💙',
        '💠クリスタルでゲームを応援して、ランキング上位を目指そう！🔥🤖',
      ],
      roleKo: '홈 가이드',
      linesKo: [
        'BGT에 오신 걸 환영해요! 아래에서 매일 출석 체크하고 하트를 눌러 💠 크리스탈을 모아보세요~',
        '무료 태국어 번역 게임은 itch.io에서 만나볼 수 있어요. 많이 응원해 주세요!',
        '아래 Top 3 시상대도 확인해 보세요! 이번 1위는 누가 될까요? 🤖✨',
        '콕콕 찔러도 괜찮지만… 너무 빨리 누르면 냉각팬이 돌아가요! 💙',
        '💠 크리스탈로 게임을 응원할수록 랭킹이 더 높이 올라가요! 🔥🤖',
      ],
      roleZh: '首页向导',
      linesZh: [
        '欢迎来到 BGT！往下滚动每日签到并点击爱心收集 💠 BGT 水晶吧~',
        '所有免费泰语翻译游戏都在 itch.io 发布，欢迎大家体验支持！',
        '看看下面的 Top 3 领奖台——谁会拿下第一名皇冠呢？🤖✨',
        '可以戳我玩哦……不过别太快，不然散热风扇要狂转啦！💙',
        '投入越多 💠 水晶为游戏应援，排行榜名次就越高哦！🔥🤖',
      ],
    },
    updates: {
      roleEn: 'Devlog Reporter',
      linesEn: [
        'Drop by here to check the latest updates and devlogs for your favorite games~',
        'This page gathers version updates and devlog posts from itch.io creators, grouped clearly by game!',
        'Use the filter buttons above to jump straight to any game you follow! 📰✨',
      ],
      roleJa: '開発ログ案内',
      linesJa: [
        'お気に入りのゲームの最新アップデートや開発ログをここでチェックしてね〜',
        'このページでは itch.io の開発者による更新情報や開発ログをゲーム別にまとめて見られます！',
        '上のフィルターボタンから気になるゲームを選んでみてくださいね！📰✨',
      ],
      roleKo: '개발 로그 리포터',
      linesKo: [
        '좋아하는 게임의 최신 업데이트와 개발 로그를 여기서 확인해 보세요~',
        '이 페이지에서는 itch.io 개발자의 업데이트 소식과 개발 로그를 게임별로 깔끔하게 모아볼 수 있어요!',
        '위 필터 버튼으로 원하는 게임의 소식만 바로 모아보세요! 📰✨',
      ],
      roleZh: '开发日志播报员',
      linesZh: [
        '欢迎来这里查看你喜欢的游戏的最新更新和开发日志~',
        '这里按游戏清晰整理了 itch.io 开发者的版本更新与开发日志动态！',
        '点击上方筛选按钮即可快速查看你关注的游戏！📰✨',
      ],
    },
    projects: {
      roleEn: 'Project Tracker',
      linesEn: [
        'Track every Thai translation project live with real-time progress percentages!',
        "Tap 'Hype!' to cheer on the team, or check the mod guide below.",
        'Use the search bar or status filters to quickly find any project. 📚✨',
      ],
      roleJa: '翻訳進捗ガイド',
      linesJa: [
        '各翻訳プロジェクトの進捗率をリアルタイムで確認できます！',
        '「楽しみ！」ボタンを押して翻訳チームに応援を送ろう！',
        '検索やステータスフィルターで気になる作品をすぐに見つけられます。📚✨',
      ],
      roleKo: '프로젝트 트래커',
      linesKo: [
        '모든 태국어 번역 프로젝트의 실시간 진행률을 확인할 수 있어요!',
        "'기대돼요!' 버튼을 눌러 번역팀을 응원하거나 모드 가이드를 확인해 보세요.",
        '검색창과 상태 필터로 원하는 프로젝트를 빠르게 찾을 수 있어요. 📚✨',
      ],
      roleZh: '项目追踪',
      linesZh: [
        '实时查看每个泰语翻译项目的进度百分比！',
        '点击「期待！」为翻译团队加油，或查看下方的补丁安装指南。',
        '使用搜索栏或状态筛选快速找到你想了解的游戏。📚✨',
      ],
    },
    vote: {
      roleEn: 'Wish Board Host',
      linesEn: [
        'These games are leading the poll! Vote to push your favorite into the Top 3!',
        "Don't see your game? Hit '+ Request Game' above to post it.",
        'Every vote helps prioritize what gets translated next! 🔥🤖',
      ],
      roleJa: 'リクエスト司会',
      linesJa: [
        '現在上位のゲームはこちら！推しをTop3に押し上げよう！',
        '遊びたいゲームがなければ、上の「新規リクエスト」から投稿してね。',
        'あなたの1票が次の翻訳作品の決定につながります！🔥🤖',
      ],
      roleKo: '요청 게시판 진행자',
      linesKo: [
        '현재 투표 상위권 게임들이에요! 최애 게임을 Top 3로 끌어올려 보세요!',
        "원하는 게임이 없다면 위의 '+ 게임 요청' 버튼을 눌러 등록해 보세요.",
        '여러분의 소중한 한 표가 다음 번역 작품을 결정해요! 🔥🤖',
      ],
      roleZh: '求汉化主持',
      linesZh: [
        '这些是目前票数领先的游戏！投票把你的最爱送上 Top 3 吧！',
        '没看到想玩的游戏？点击上方的「+ 求汉化」提交吧。',
        '每一票都会影响下一个优先翻译的游戏哦！🔥🤖',
      ],
    },
    rank: {
      roleEn: 'Leaderboard Announcer',
      linesEn: [
        'Welcome to the real-time leaderboards honoring our top supporters and clickers!',
        'Tap any member name to view their profile card, frame, and pinned badges!',
        'The Loy Krathong 2026 Hall of Fame is archived permanently here too. 🏆✨',
      ],
      roleJa: 'ランキング実況',
      linesJa: [
        'リアルタイムランキングへようこそ！トップサポーターと応援団を紹介中です。',
        'メンバー名をタップするとプロフィールカードやバッジを確認できます！',
        'ロイクラトン2026の殿堂入り記録もここに永久保存されています。🏆✨',
      ],
      roleKo: '랭킹 아나운서',
      linesKo: [
        '최고의 서포터와 응원단을 기리는 실시간 랭킹에 오신 걸 환영해요!',
        '멤버 이름을 탭하면 프로필 카드, 프레임, 배지를 볼 수 있어요!',
        '로이 끄라통 2026 명예의 전당 기록도 영구 보관되어 있어요. 🏆✨',
      ],
      roleZh: '榜单播报员',
      linesZh: [
        '欢迎来到实时排行榜，致敬我们的顶级支持者与应援达人！',
        '点击任意成员名称即可查看资料卡、头像框与徽章！',
        '2026 水灯节名人堂也永久保存在这里哦。🏆✨',
      ],
    },
    eval: {
      roleEn: 'Review Desk',
      linesEn: [
        'Finished playing a game? Share your rating and feedback here—every note matters!',
        'Your first review each day earns +100 💠 bonus Crystals! 📝',
        'Psst... try not to submit all 1-stars with zero explanation... weird things happen 👀',
      ],
      roleJa: 'レビュー受付',
      linesJa: [
        'プレイ後はぜひ感想と評価を送ってください！すべての意見が力になります。',
        '1日1回目の評価で+100 💠ボーナスクリスタルがもらえるよ！📝',
        'こっそり忠告…理由なしで全部★1にすると、変なことが起きるかも… 👀',
      ],
      roleKo: '리뷰 데스크',
      linesKo: [
        '게임을 다 플레이하셨나요? 별점과 후기를 남겨주세요—모든 의견이 큰 힘이 됩니다!',
        '하루 첫 리뷰 작성 시 +100 💠 보너스 크리스탈을 드려요! 📝',
        '쉿… 이유 없이 전부 별 1개만 주면 이상한 일이 벌어질지도 몰라요… 👀',
      ],
      roleZh: '评价服务台',
      linesZh: [
        '玩完游戏了吗？欢迎分享评分和反馈——每一条意见都很重要！',
        '每天首次评价可获得 +100 💠 奖励水晶！📝',
        '嘘……别无缘无故全给 1 星哦……可能会发生奇怪的事 👀',
      ],
    },
    donate: {
      roleEn: 'Supporter Desk',
      linesEn: [
        'All games are 100% free! Scan the QR if you want to buy the team a coffee.',
        'No Discord needed—just upload your slip right here to claim your VIP role! 🎁',
        'Support totals stack forever for higher permanent ranks and daily crystal bonuses.',
      ],
      roleJa: '支援サポート',
      linesJa: [
        'すべてのゲームが完全無料！コーヒー1杯分の応援も大歓迎です。',
        'DiscordなしでもOK！ここから明細をアップすればVIPランクが付与されます🎁',
        '支援額は累計加算され、永久ランクと毎日ボーナスがアップします！',
      ],
      roleKo: '후원 데스크',
      linesKo: [
        '모든 게임은 100% 무료예요! 팀에게 커피 한 잔 선물하고 싶다면 QR을 스캔해 주세요.',
        'Discord가 없어도 괜찮아요! 영수증을 올리면 VIP 등급을 바로 받을 수 있어요 🎁',
        '후원 금액은 영구 누적되어 더 높은 등급과 일일 크리스탈 보너스를 받을 수 있어요.',
      ],
      roleZh: '赞助服务台',
      linesZh: [
        '所有游戏 100% 免费！如果想请团队喝杯咖啡，可以扫描二维码。',
        '无需 Discord——直接在这里上传回执即可领取 VIP 身份组！🎁',
        '支持金额永久累计，可解锁更高等级和每日水晶奖励。',
      ],
    },
    dev: {
      roleEn: 'Creator Ambassador',
      linesEn: [
        'Meet the original creators who kindly licensed their games for Thai translation!',
        'Leave your first encouraging comment of the day to earn +100 💠 Crystals! 🤝',
        'Send a heart to show love directly to indie developers. ✨',
      ],
      roleJa: '開発者アンバサダー',
      linesJa: [
        'タイ語翻訳を快諾してくださった原作開発者の方々をご紹介しています！',
        '1日最初の応援コメントで+100 💠クリスタルをプレゼント！🤝',
        'ハートを送ってインディー開発者へ直接応援を届けよう。✨',
      ],
      roleKo: '개발자 앰배서더',
      linesKo: [
        '태국어 번역을 기꺼이 허락해 주신 원작 개발자분들을 소개합니다!',
        '오늘의 첫 응원 댓글을 남기면 +100 💠 크리스탈을 드려요! 🤝',
        '인디 개발자들에게 하트로 직접 응원의 마음을 전해 보세요. ✨',
      ],
      roleZh: '开发者大使',
      linesZh: [
        '认识这些慷慨授权泰语翻译的原作开发者们吧！',
        '每天留下第一条应援评论即可获得 +100 💠 水晶！🤝',
        '点亮爱心，直接向独立开发者表达支持吧。✨',
      ],
    },
    quiz: {
      roleEn: 'Quiz Game Host',
      linesEn: [
        'Welcome to the BGT Quiz Minigame! Test yourself on Characters, Audio, and Scenes 🎮',
        'Answer faster with fewer hints to earn bonus points and top the Leaderboard!',
        'Pick Easy, Medium, or Hard and start your streak right now! 💙',
      ],
      roleJa: 'クイズ司会',
      linesJa: [
        'BGTクイズミニゲームへようこそ！キャラ・BGM・背景の3モードに挑戦しよう🎮',
        'ヒントを少なく素早く答えて高スコアを目指そう！',
        'かんたん・ふつう・むずかしいを選んで連続正解にチャレンジ！💙',
      ],
      roleKo: '퀴즈 진행자',
      linesKo: [
        'BGT 퀴즈 미니게임에 오신 걸 환영해요! 캐릭터, 사운드, 배경에 도전해 보세요 🎮',
        '힌트를 적게 쓰고 빠르게 맞혀 높은 점수로 리더보드 1위를 노려보세요!',
        '쉬움, 보통, 어려움을 선택해 연속 정답 기록을 세워 보세요! 💙',
      ],
      roleZh: '猜谜主持',
      linesZh: [
        '欢迎来到 BGT 猜谜小游戏！挑战角色、音乐和场景三大模式 🎮',
        '提示越少、作答越快，奖励分越高，快冲上排行榜榜首吧！',
        '选择简单、中等或困难，立刻开始你的连胜挑战！💙',
      ],
    },
  };
  const m = map[page];
  if (lang === 'en') return { role: m.roleEn, lines: m.linesEn };
  if (lang === 'ko') return { role: m.roleKo, lines: m.linesKo };
  if (lang === 'zh') return { role: m.roleZh, lines: m.linesZh };
  return { role: m.roleJa, lines: m.linesJa };
}

export function getProtoBlushLines(lang: SiteLang): string[] {
  if (lang === 'en') {
    return [
      'Beep—! Why did you poke me?! My sensors are overheating >///< 💙',
      'Whoa~ please be gentle with my cheek, my screen is blushing!',
      'Hmph, poking me counts as cheering too, right? Thanks! ✨',
    ];
  }
  if (lang === 'ja') {
    return [
      'ピピッ！どうしてつつくんですか〜？センサーが熱くなっちゃいます >///< 💙',
      'もうっ、ほっぺは優しくしてくださいね！画面が赤くなっちゃいます！',
      'えへへ、それも応援ってことにしておきますね！ありがとう！✨',
    ];
  }
  if (lang === 'ko') {
    return [
      '삐빅—! 왜 저를 콕 찌르세요?! 센서가 과열되고 있어요 >///< 💙',
      '어엇~ 볼은 살살 만져주세요, 화면이 빨개지잖아요!',
      '흥, 찌르는 것도 응원인 셈 칠게요! 고마워요! ✨',
    ];
  }
  if (lang === 'zh') {
    return [
      '哔哔—！怎么突然戳我呀？！传感器都要过热了 >///< 💙',
      '哎呀~ 脸颊请轻一点啦，我的屏幕都害羞泛红了！',
      '哼，戳我也算一种加油打气对吧？谢谢你！✨',
    ];
  }
  return [];
}

export function getProtoCheerLines(lang: SiteLang): string[] {
  if (lang === 'en') {
    return [
      'Whoa! Amazing combo! Keep those hearts coming! ⚡💙',
      'Power surge detected! Bonus crystal multiplier rising! 🔥',
      'GO! GO! BGT Team loves your energy! ✨',
    ];
  }
  if (lang === 'ja') {
    return [
      'すごいコンボ！どんどんハートを送ってください！⚡💙',
      'エネルギー上昇中！クリスタル倍率アップ！🔥',
      'ファイト！あなたの応援がチームに届いています！✨',
    ];
  }
  if (lang === 'ko') {
    return [
      '우와! 대단한 콤보예요! 하트를 계속 보내주세요! ⚡💙',
      '에너지 급상승 감지! 보너스 크리스탈 배율 상승 중! 🔥',
      '파이팅! BGT 팀이 여러분의 에너지를 사랑해요! ✨',
    ];
  }
  if (lang === 'zh') {
    return [
      '哇！超棒的连击！继续送出爱心吧！⚡💙',
      '检测到能量暴涨！奖励水晶倍率正在提升！🔥',
      '加油！BGT 团队超爱你的热情！✨',
    ];
  }
  return [];
}
