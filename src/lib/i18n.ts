import type { PageId, ProjectStatus } from './types';
import type { QuizDifficulty, QuizPowerUpType, QuizReportReason } from './quiz';

export type SiteLang = 'th' | 'en' | 'ja';

export interface SiteLangOption {
  id: SiteLang;
  short: string;
  label: string;
  native: string;
}

export const SITE_LANGS: SiteLangOption[] = [
  { id: 'th', short: 'TH', label: 'Thai', native: 'ไทย' },
  { id: 'en', short: 'EN', label: 'English', native: 'English' },
  { id: 'ja', short: 'JA', label: 'Japanese', native: '日本語' },
];

export function isValidSiteLang(value: unknown): value is SiteLang {
  return value === 'th' || value === 'en' || value === 'ja';
}

export function nextSiteLang(current: SiteLang): SiteLang {
  if (current === 'th') return 'en';
  if (current === 'en') return 'ja';
  return 'th';
}

export function pickLang<T>(lang: SiteLang, values: { th: T; en: T; ja: T }): T {
  return values[lang] ?? values.th;
}

export function getDocumentTitle(lang: SiteLang): string {
  return pickLang(lang, {
    th: 'Ben the Game Translator • ศูนย์รวมชุมชนเกมแปลไทยฟรี',
    en: 'Ben the Game Translator • Free Thai Game Translation Hub',
    ja: 'Ben the Game Translator • 無料タイ語ゲーム翻訳コミュニティ',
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
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return num.toLocaleString('en-US');
}

export function getNavLabel(pageId: PageId, lang: SiteLang): string {
  const map: Record<PageId, { th: string; en: string; ja: string }> = {
    home: { th: 'หน้าหลัก', en: 'Home', ja: 'ホーム' },
    projects: { th: 'โปรเจกต์', en: 'Projects', ja: 'プロジェクト' },
    vote: { th: 'ขอเกม', en: 'Wish', ja: 'リクエスト' },
    rank: { th: 'อันดับ', en: 'Ranks', ja: 'ランキング' },
    eval: { th: 'ประเมิน', en: 'Review', ja: '評価' },
    donate: { th: 'สนับสนุน', en: 'Support', ja: '支援' },
    dev: { th: 'ผู้พัฒนา', en: 'Creators', ja: '開発者' },
    quiz: { th: 'มินิเกม', en: 'Quiz', ja: 'ミニゲーム' },
  };
  return pickLang(lang, map[pageId]);
}

export function getRoleTierLabel(tier: number, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  const map: Record<number, { en: string; ja: string }> = {
    99: { en: '🌌👑 『 BGT Universe Creator 』 ✨', ja: '🌌👑 『 BGTユニバース創造者 』 ✨' },
    4: { en: '👑 『 Order of Eternal Guardians 』', ja: '👑 『 永遠の守護騎士団 』' },
    3: { en: '💖 『 Heart Guardian 』', ja: '💖 『 ハートガーディアン 』' },
    2: { en: '📜 『 Chronicle Supporter 』', ja: '📜 『 記録支援者 』' },
    1: { en: '🦴 『 Community Supporter 』', ja: '🦴 『 サポーター 』' },
    [-1]: { en: '『🦊』 Member', ja: '『🦊』 メンバー' },
    0: { en: '✨ BGT Community Member', ja: '✨ BGTコミュニティメンバー' },
  };
  return map[tier]?.[lang] ?? fallback;
}

export function getRoleShortLabel(tier: number, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  const map: Record<number, { en: string; ja: string }> = {
    99: { en: 'BGT Creator (Admin)', ja: 'BGT創造者 (管理者)' },
    4: { en: 'Eternal Guardian', ja: '永遠の守護者' },
    3: { en: 'Heart Guardian', ja: 'ハートガーディアン' },
    2: { en: 'Chronicle Supporter', ja: '記録支援者' },
    1: { en: 'Supporter', ja: 'サポーター' },
    [-1]: { en: 'Member', ja: 'メンバー' },
    0: { en: 'BGT Member', ja: 'BGTメンバー' },
  };
  return map[tier]?.[lang] ?? fallback;
}

const LEVEL_TITLE_MAP: Record<number, { en: string; ja: string }> = {
  1: { en: '🌱 Apprentice Fox Cub', ja: '🌱 見習い子狐' },
  3: { en: '🍂 Little Forest Explorer', ja: '🍂 小さな森の探検家' },
  5: { en: '🐾 Soft-Paw Traveler', ja: '🐾 ふわふわ肉球の旅人' },
  8: { en: '📖 Rookie Reader', ja: '📖 新米リーダー' },
  10: { en: '☕ Midnight Barista', ja: '☕ 深夜のバリスタ' },
  15: { en: '🌙 Late-Night Watcher', ja: '🌙 夜更かしの見守り人' },
  20: { en: '🕯️ Spark of Inspiration', ja: '🕯️ ひらめきの灯火' },
  25: { en: '🪶 Assistant Proofreader', ja: '🪶 校正アシスタント' },
  30: { en: '⚔️ BGT Volunteer Soldier', ja: '⚔️ BGT義勇兵' },
  35: { en: '🏹 Cheer Archer', ja: '🏹 応援の弓兵' },
  40: { en: '🛡️ Knight of Translations', ja: '🛡️ 翻訳の守護騎士' },
  45: { en: '⚜️ Honorable Knight', ja: '⚜️ 栄誉の騎士' },
  50: { en: '🎖️ General of the Heart Army', ja: '🎖️ ハート軍団の将軍' },
  60: { en: '🌊 Master of Faith', ja: '🌊 信念の導き手' },
  70: { en: '💎 Noble of the Word Temple', ja: '💎 言葉の神殿の貴族' },
  75: { en: '🔮 Mage of Words', ja: '🔮 言霊の魔導士' },
  80: { en: '🌌 Starlight Sage', ja: '🌌 星明かりの賢者' },
  90: { en: '🦅 Guardian of the Eternal Tower', ja: '🦅 永遠の塔の守護者' },
  100: { en: '👑 Royalty of Encouragement', ja: '👑 応援の王族' },
  110: { en: '💜 Grand Chancellor', ja: '💜 大宰相' },
  120: { en: '🗡️ Amethyst Royal Guard', ja: '🗡️ 紫水晶の近衛兵' },
  130: { en: '🌸 Sakura Empress / Emperor', ja: '🌸 桜の女帝 / 皇帝' },
  140: { en: '🎀 Pink Spellcaster', ja: '🎀 桃色の魔導師' },
  150: { en: '🏰 Monarch of the Realm', ja: '🏰 王国の君主' },
  160: { en: '🌹 Crimson Rose Warlord', ja: '🌹 紅薔薇の武将' },
  170: { en: '🩸 Ruby Sovereign', ja: '🩸 ルビーの覇王' },
  185: { en: '🔥 Lord of Heartfire', ja: '🔥 心の炎の主' },
  200: { en: '👑 Golden Emperor', ja: '👑 黄金の皇帝' },
  225: { en: '☀️ Sovereign of Dawn', ja: '☀️ 暁の大王' },
  250: { en: '⚡ Thunder Emperor', ja: '⚡ 雷帝' },
  275: { en: '🐉 Golden Dragon King', ja: '🐉 黄金竜王' },
  300: { en: '🌟 Starlight Deity', ja: '🌟 星々の守護神' },
  350: { en: '🌋 Inferno God', ja: '🌋 煉獄の炎神' },
  400: { en: '☄️ Meteor Archdeity', ja: '☄️ 流星の大神' },
  450: { en: '🔱 Lord of Ancient Legends', ja: '🔱 古の伝説の主' },
  500: { en: '🌌 Galaxy Creator', ja: '🌌 銀河を創る神' },
  600: { en: '🏆 King of the Cosmos', ja: '🏆 宇宙の王者' },
  700: { en: '🌀 Dimension Commander', ja: '🌀 次元の統率者' },
  800: { en: '🪐 Multiverse Sovereign', ja: '🪐 多元宇宙の支配者' },
  900: { en: '🌠 Eternal Archon', ja: '🌠 永遠の最高神' },
  1000: { en: '✨ Lawmaker of the Universe', ja: '✨ 宇宙の理を紡ぐ者' },
  1250: { en: '🌈 Spirit of Rainbow Light', ja: '🌈 虹光の精霊' },
  1500: { en: '♾️ Timeless Being', ja: '♾️ 時を超越せし者' },
  1750: { en: '👁️ Watcher of All Things', ja: '👁️ 万象を見通す者' },
  2000: { en: '👑🔥 Supreme God of BGT', ja: '👑🔥 BGTの最高神' },
};

export function getLocalizedLevelTitle(minLv: number, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  return LEVEL_TITLE_MAP[minLv]?.[lang] ?? fallback;
}

export function getLocalizedTitleByThai(thTitle: string, minLv: number, lang: SiteLang): string {
  if (lang === 'th') return thTitle;
  if (!thTitle) return getLocalizedLevelTitle(minLv, thTitle, lang);
  if (thTitle.includes('บัญชีที่ถูกลบ') || thTitle.includes('[666]') || thTitle.includes('ผู้ต้องคำสาป')) return pickLang(lang, { th: thTitle, en: '∅ [666] Deleted Account', ja: '∅ [666] 削除されたアカウント' });
  if (thTitle.includes('ARCHIVE #000') || thTitle.includes('ผู้เฝ้าดูรอยร้าว') || thTitle.includes('ราชาคำสาป')) return pickLang(lang, { th: thTitle, en: '▓▒░ ARCHIVE #000 • Rift Watcher', ja: '▓▒░ ARCHIVE #000 • 亀裂の観測者' });
  if (thTitle.includes('แฟนตัวยงอันดับ 1')) return pickLang(lang, { th: thTitle, en: '🏆 #1 BGT Superfan', ja: '🏆 BGTガチ勢 #1' });
  if (thTitle.includes('แฟนตัวยงอันดับ 2')) return pickLang(lang, { th: thTitle, en: '🥈 #2 BGT Superfan', ja: '🥈 BGTガチ勢 #2' });
  if (thTitle.includes('แฟนตัวยงอันดับ 3')) return pickLang(lang, { th: thTitle, en: '🥉 #3 BGT Superfan', ja: '🥉 BGTガチ勢 #3' });
  return LEVEL_TITLE_MAP[minLv]?.[lang] ?? thTitle;
}

const ACH_MAP: Record<string, { titleEn: string; descEn: string; titleJa: string; descJa: string }> = {
  first_checkin: { titleEn: 'First Step Home', descEn: 'Check in for 1 day', titleJa: 'BGTへの第一歩', descJa: '1日チェックインを達成' },
  streak_7: { titleEn: '7-Day Devotee', descEn: 'Check in for 7 total days', titleJa: '7日間の常連', descJa: '累計7日チェックインを達成' },
  streak_30: { titleEn: '30-Day Guardian Legend', descEn: 'Check in for 30 total days', titleJa: '30日の伝説', descJa: '累計30日チェックインを達成' },
  lv_20: { titleEn: 'Spark of Inspiration', descEn: 'Reach Lv.20 via hearts', titleJa: 'ひらめきの灯火', descJa: 'ハートでLv.20に到達' },
  lv_50: { titleEn: 'Heart Army General', descEn: 'Reach Lv.50 via hearts', titleJa: 'ハート軍団の将軍', descJa: 'ハートでLv.50に到達' },
  lv_100: { titleEn: 'Royalty of Encouragement', descEn: 'Reach Lv.100 via hearts', titleJa: '応援の王族', descJa: 'ハートでLv.100に到達' },
  softcap_farmer: { titleEn: 'Finger-Lock Farmer', descEn: 'Hit daily heart farm soft cap (2,000+)', titleJa: '限界突破ファーマー', descJa: '1日のハート獲得上限(2,000+)に到達' },
  first_eval: { titleEn: 'First-Time Critic', descEn: 'Submit your first translation review', titleJa: '新人レビューアー', descJa: '初めて翻訳レビューを送信' },
  first_vote: { titleEn: 'Voice for Favorite Games', descEn: 'Spend BGT Crystals to vote on a game', titleJa: '推しゲームへの一票', descJa: 'BGTクリスタルでゲームに投票' },
  wish_maker: { titleEn: 'Translation Hunter', descEn: 'Request a game on the Wish Board', titleJa: '翻訳ハンター', descJa: 'リクエストボードにゲームを投稿' },
  dev_supporter: { titleEn: 'Creator Cheerleader', descEn: 'Send hearts or comment for an original creator', titleJa: '開発者の応援団', descJa: '開発者にハートやコメントを送る' },
  over_quota_vote: { titleEn: 'Dedicated Voter', descEn: 'Vote past the regular daily quota (6+)', titleJa: '本気の投票者', descJa: '1日に通常枠を超えて投票(6回以上)' },
  event_loykrathong: { titleEn: 'Loy Krathong 2026', descEn: 'Join the Loy Krathong 2026 event', titleJa: 'ロイクラトン2026', descJa: 'ロイクラトン2026イベントに参加' },
  event_xmas: { titleEn: 'BGT Santa 2026', descEn: 'Join the Christmas 2026 event', titleJa: 'BGTサンタ2026', descJa: 'クリスマス2026イベントに参加' },
  vip_patron: { titleEn: 'Guardian of BGT', descEn: 'Support the translation team or creators', titleJa: 'BGTの守護者', descJa: '翻訳チームや開発者を支援' },
  ws_craft_10: { titleEn: 'Hardworking Elf', descEn: 'Craft and share 10 Christmas gifts', titleJa: '働き者のエルフ', descJa: 'クリスマスギフトを10個作成して配布' },
  ws_craft_100: { titleEn: 'Workshop Manager', descEn: 'Craft and share 100 Christmas gifts', titleJa: '工房マネージャー', descJa: 'クリスマスギフトを100個作成して配布' },
  ws_max_speed: { titleEn: '3-Second Hands!', descEn: 'Upgrade workshop craft time down to 3s (Lv.25)', titleJa: '神速の3秒クラフト！', descJa: '工房の作成時間を最短3秒(Lv.25)に強化' },
  ws_hit_epic: { titleEn: 'Lucky Crystal Box', descEn: 'Roll an EPIC gift box (+400 💠)', titleJa: '幸運のクリスタル箱', descJa: 'EPICギフトボックス(+400 💠)を獲得' },
  ws_hit_leg: { titleEn: 'Golden Santa Blessing', descEn: 'Roll a LEGENDARY gift box (+2,000 💠)', titleJa: '黄金サンタの祝福', descJa: 'LEGENDARYギフトボックス(+2,000 💠)を獲得' },
  ws_hit_myth: { titleEn: '0.01% Miracle (MYTHIC)', descEn: 'Roll the 0.01% Cosmic Gold box (+10,000 💠)!', titleJa: '0.01%の奇跡 (MYTHIC)', descJa: '0.01%の宇宙黄金箱(+10,000 💠)を獲得！' },
  secret_curse_1: { titleEn: 'Deleted Account [666]', descEn: 'Discover the Archive #000 signal anomaly', titleJa: '削除されたアカウント [666]', descJa: 'アーカイブ#000の異常信号を発見' },
  secret_reload_5: { titleEn: 'Reloading Won\'t Erase It', descEn: 'Reload more than 5 times until Archive #000 leaks', titleJa: '更新しても消えない…', descJa: '5回以上リロードしてアーカイブ#000を流出させる' },
  secret_curse_king: { titleEn: 'Archive #000 Sealer', descEn: 'Solve and seal ARCHIVE #000', titleJa: 'アーカイブ#000の封印者', descJa: 'ARCHIVE #000の謎を解き封印する' },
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
  return lang === 'en'
    ? { title: entry.titleEn, desc: entry.descEn }
    : { title: entry.titleJa, desc: entry.descJa };
}

const DECO_MAP: Record<string, { nameEn: string; reqEn: string; nameJa: string; reqJa: string }> = {
  none: { nameEn: 'No Frame', reqEn: 'Default unlocked', nameJa: 'フレームなし', reqJa: '初期解放' },
  fox_ears: { nameEn: '🦊 BGT Fox Ears', reqEn: 'Check in 1 day', nameJa: '🦊 BGTキツネ耳', reqJa: '1日チェックイン' },
  sakura: { nameEn: '🌸 Sakura Petals', reqEn: '3 total check-ins', nameJa: '🌸 桜の花びら', reqJa: '累計3日チェックイン' },
  xmas: { nameEn: '🎄 Xmas Wreath', reqEn: '5 total check-ins', nameJa: '🎄 クリスマスリース', reqJa: '累計5日チェックイン' },
  cyber: { nameEn: '⚡ Cyber Neon', reqEn: '7 total check-ins', nameJa: '⚡ サイバーネオン', reqJa: '累計7日チェックイン' },
  fire: { nameEn: '🔥 Hellfire', reqEn: 'Reach Lv.20+', nameJa: '🔥 煉獄の炎', reqJa: 'Lv.20以上に到達' },
  cursed: { nameEn: '▓ [666] Broken Signal I', reqEn: 'Discover Archive #000', nameJa: '▓ [666] 信号断絶 I', reqJa: 'アーカイブ#000を発見' },
  cursed_2: { nameEn: '∅ Lost Log II', reqEn: 'Reach Archive #000 Stage 2', nameJa: '∅ 喪失ログ II', reqJa: 'アーカイブ#000 段階2' },
  cursed_3: { nameEn: '▒░ Signal Rift III', reqEn: 'Reach Archive #000 Stage 3', nameJa: '▒░ 信号の亀裂 III', reqJa: 'アーカイブ#000 段階3' },
  cursed_4: { nameEn: '█ USER_666 // NO_SIGNAL', reqEn: 'Survive all 4 Archive #000 stages', nameJa: '█ USER_666 // NO_SIGNAL', reqJa: '全4段階の異常を突破' },
  curse_king: { nameEn: '▓▒░ ARCHIVE #000', reqEn: 'Seal Archive #000', nameJa: '▓▒░ ARCHIVE #000', reqJa: 'アーカイブ#000を封印' },
  celestial: { nameEn: '👑 VIP Guardian Crown', reqEn: 'Supporter / VIP', nameJa: '👑 VIP守護の王冠', reqJa: 'サポーター / VIP限定' },
  krathong_supreme: { nameEn: '🪷✨ Golden Lotus 2026', reqEn: 'Top 3 Loy Krathong 2026', nameJa: '🪷✨ 黄金の蓮2026', reqJa: 'ロイクラトン2026 Top3' },
  admin_cosmic: { nameEn: '🌌👑 Cosmic Emperor BGT', reqEn: 'Admin exclusive', nameJa: '🌌👑 BGT宇宙皇帝', reqJa: '管理者専用' },
  admin_fox_cyber: { nameEn: '🦊🔥 BGT Cyber Fox Ears', reqEn: 'Admin only (test)', nameJa: '🦊🔥 BGTサイバー狐耳', reqJa: '管理者限定（テスト）' },
  quiz_fan_1: { nameEn: '🏆 #1 Superfan Crown', reqEn: 'Hold #1 on Quiz Leaderboard (auto-revoked if overtaken)', nameJa: '🏆 ガチ勢王冠 #1', reqJa: 'クイズ1位限定（抜かれると自動回収）' },
  quiz_fan_2: { nameEn: '🥈 #2 Superfan Wings', reqEn: 'Hold #2 on Quiz Leaderboard (auto-revoked if overtaken)', nameJa: '🥈 ガチ勢の銀翼 #2', reqJa: 'クイズ2位限定（抜かれると自動回収）' },
  quiz_fan_3: { nameEn: '🥉 #3 Superfan Crest', reqEn: 'Hold #3 on Quiz Leaderboard (auto-revoked if overtaken)', nameJa: '🥉 ガチ勢の銅炎 #3', reqJa: 'クイズ3位限定（抜かれると自動回収）' },
  ac_frame_1: { nameEn: '🖱️ Neon Clicker', reqEn: '???', nameJa: '🖱️ ネオンクリッカー', reqJa: '???' },
  ac_frame_2: { nameEn: '🦾 Holo Plasma', reqEn: '???', nameJa: '🦾 ホロプラズマ', reqJa: '???' },
  ac_frame_3: { nameEn: '💸 Obsidian Gold Ring', reqEn: '???', nameJa: '💸 黒曜金リング', reqJa: '???' },
  ac_frame_4: { nameEn: '💎👑 Diamond Finger', reqEn: '???', nameJa: '💎👑 ダイヤの皇帝指', reqJa: '???' },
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
  return lang === 'en'
    ? { name: entry.nameEn, req: entry.reqEn }
    : { name: entry.nameJa, req: entry.reqJa };
}

export function getProfileBgLabel(id: string, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  const map: Record<string, { en: string; ja: string }> = {
    none: { en: 'BGT Standard', ja: 'BGT標準' },
    xmas_frost: { en: '❄️ Xmas Frost', ja: '❄️ クリスマス霜' },
    forest_mint: { en: '🌲 Emerald Forest', ja: '🌲 エメラルドの森' },
    sunset_fox: { en: '🦊 Sunset Fox', ja: '🦊 夕暮れの狐' },
    sakura_night: { en: '🌸 Sakura Night', ja: '🌸 夜桜' },
    crimson_exe: { en: '▓▒░ Lost Signal #000', ja: '▓▒░ 信号喪失 #000' },
  };
  return map[id]?.[lang] ?? fallback;
}

export function getProjectStatusLabel(status: ProjectStatus, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  const map: Record<ProjectStatus, { en: string; ja: string }> = {
    translating: { en: 'Translating', ja: '翻訳中' },
    updating: { en: 'Updating', ja: '更新中' },
    qc: { en: 'QC / Editing', ja: '校正 / QC' },
    testing: { en: 'Testing', ja: 'テスト中' },
    paused: { en: 'Paused', ja: '一時停止' },
    released: { en: 'Released', ja: '公開済み' },
    updated: { en: 'Updated', ja: '更新済み' },
  };
  return map[status]?.[lang] ?? fallback;
}

export function getCapsuleName(id: string, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  const map: Record<string, { en: string; ja: string }> = {
    jackpot: { en: 'Cosmic JACKPOT Ball', ja: '宇宙JACKPOTボール' },
    ssr: { en: 'Golden SSR Ball', ja: '黄金SSRボール' },
    sr: { en: 'Amethyst SR Ball', ja: '紫水晶SRボール' },
    r_plus: { en: 'Crystal R+ Ball', ja: 'クリスタルR+ボール' },
    r: { en: 'Emerald R Ball', ja: 'エメラルドRボール' },
    n_60: { en: '60% Refund Ball', ja: '60%還元ボール' },
    n_30: { en: '30% Refund Ball', ja: '30%還元ボール' },
    salt: { en: 'Salt Dust Ball', ja: '塩ボール (ハズレ)' },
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
    });
  }
  if (totalScore >= 14) {
    return pickLang(lang, {
      th: fallback,
      en: { label: 'Great', message: 'Glad you enjoyed it! We will keep polishing even further.' },
      ja: { label: '高評価', message: '楽しんでいただけて嬉しいです！さらに品質を磨いていきます。' },
    });
  }
  if (totalScore >= 10) {
    return pickLang(lang, {
      th: fallback,
      en: { label: 'Good', message: 'Thanks for the honest review! Tell us anything we should improve.' },
      ja: { label: '普通', message: '率直なご意見をありがとうございます。改善点があればぜひ教えてください。' },
    });
  }
  return pickLang(lang, {
    th: fallback,
    en: { label: 'Needs Polish', message: 'Please share specific typos or issues so we can fix them promptly.' },
    ja: { label: '要改善', message: '誤字や不具合の箇所を教えていただければ、速やかに修正いたします。' },
  });
}

export function getWorkshopRankLocalized(exp: number, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  if (exp >= 500) return pickLang(lang, { th: fallback, en: '🎅 Legendary Head Santa', ja: '🎅 伝説の大サンタ' });
  if (exp >= 300) return pickLang(lang, { th: fallback, en: '🏭 Master Toymaker', ja: '🏭 伝説の工房長' });
  if (exp >= 150) return pickLang(lang, { th: fallback, en: '🎁 Senior Gift Wrapper', ja: '🎁 熟練ラッピング職人' });
  if (exp >= 60) return pickLang(lang, { th: fallback, en: '🧝 Swift Workshop Elf', ja: '🧝 敏腕エルフ職人' });
  return pickLang(lang, { th: fallback, en: '🎀 Apprentice Elf', ja: '🎀 見習いエルフ' });
}

export function getVoteTierLocalized(votesToday: number, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  if (votesToday < 5) return pickLang(lang, { th: fallback, en: 'Standard Rate', ja: '通常レート' });
  if (votesToday < 10) return pickLang(lang, { th: fallback, en: 'Tier 2 Rate', ja: 'ティア2' });
  if (votesToday < 20) return pickLang(lang, { th: fallback, en: 'Tier 3 Rate', ja: 'ティア3' });
  return pickLang(lang, { th: fallback, en: 'Over-Quota Rate', ja: '超過レート' });
}

export function getThaiModHubText(
  hub: { title: string; subtitle: string; description: string },
  lang: SiteLang
): { title: string; subtitle: string; description: string } {
  if (lang === 'th') return hub;
  const isDefaultSub = hub.subtitle.includes('ตัวโหลดเกมแปลไทยอัตโนมัติ');
  const isDefaultDesc = hub.description.includes('รวมทุกเกมแปลไทยฟรีไว้ในที่เดียว');
  return {
    title: hub.title,
    subtitle: isDefaultSub
      ? pickLang(lang, {
          th: hub.subtitle,
          en: 'Automatic Thai Game Mod Installer (PC & Mobile)',
          ja: 'タイ語ゲームMod自動インストーラー (PC・モバイル対応)',
        })
      : hub.subtitle,
    description: isDefaultDesc
      ? pickLang(lang, {
          th: hub.description,
          en: 'All free Thai-translated games in one place. Automatically install and update Thai patches on Windows, Android, and iOS—no manual downloads required.',
          ja: '無料のタイ語翻訳ゲームをひとつに集約。Windows・Android・iOSでパッチを自動インストール＆更新できるため、個別に探す手間はもう不要です。',
        })
      : hub.description,
  };
}

export function getQuizDifficultyLabel(diff: QuizDifficulty, lang: SiteLang): string {
  const map: Record<QuizDifficulty, { th: string; en: string; ja: string }> = {
    easy: { th: 'ง่าย', en: 'Easy', ja: 'かんたん' },
    medium: { th: 'ปานกลาง', en: 'Medium', ja: 'ふつう' },
    hard: { th: 'ยาก', en: 'Hard', ja: 'むずかしい' },
  };
  return pickLang(lang, map[diff]);
}

export function getQuizDifficultyDesc(diff: QuizDifficulty, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  const map: Record<QuizDifficulty, { en: string; ja: string }> = {
    easy: {
      en: 'Full silhouette / wider reveal grid & longer audio snippet',
      ja: 'フルシルエット・広いオープン枠・長めの音声サンプル',
    },
    medium: {
      en: 'Balanced reveal grid, partial silhouette & standard timer',
      ja: 'バランスの取れた表示枠・一部シルエット・標準タイマー',
    },
    hard: {
      en: 'Full mystery cover, short audio clip & tight countdown',
      ja: '完全ミステリー枠・短い音声クリップ・短い制限時間',
    },
  };
  return map[diff]?.[lang] ?? fallback;
}

export function getQuizReportReasonLabel(reason: QuizReportReason, fallback: string, lang: SiteLang): string {
  if (lang === 'th') return fallback;
  const map: Record<QuizReportReason, { en: string; ja: string }> = {
    broken_image: { en: 'Image failed to load / blank', ja: '画像が表示されない / 破損' },
    silent_audio: { en: 'Audio missing / too quiet', ja: '音声が流れない / 小さすぎる' },
    wrong_answer: { en: 'Wrong answer / typo in choices', ja: '正解が誤り / 選択肢の誤字' },
    other: { en: 'Other issue', ja: 'その他の不具合' },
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
  const map: Record<QuizPowerUpType, { nameEn: string; descEn: string; nameJa: string; descJa: string }> = {
    cut: {
      nameEn: 'Cut Wrong Choice',
      descEn: 'Removes 1 wrong option (no penalty)',
      nameJa: '不正解を1つ消す',
      descJa: '間違いの選択肢を1つ除外（減点なし）',
    },
    reveal: {
      nameEn: 'Extra Reveal',
      descEn: 'Opens extra tiles / extends audio (no penalty)',
      nameJa: '追加オープン',
      descJa: '追加パネル表示 / 音声延長（減点なし）',
    },
    freeze: {
      nameEn: 'Time Freeze',
      descEn: 'Pauses timer & score decay for 8s',
      nameJa: '時間停止',
      descJa: '8秒間タイマーと減点を停止',
    },
  };
  const m = map[type];
  return lang === 'en'
    ? { name: m.nameEn, desc: m.descEn }
    : { name: m.nameJa, desc: m.descJa };
}

export function getProtoScriptLocalized(
  page: PageId,
  fallback: { role: string; lines: string[] },
  lang: SiteLang
): { role: string; lines: string[] } {
  if (lang === 'th') return fallback;
  const map: Record<PageId, { roleEn: string; linesEn: string[]; roleJa: string; linesJa: string[] }> = {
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
    },
  };
  const m = map[page];
  return lang === 'en'
    ? { role: m.roleEn, lines: m.linesEn }
    : { role: m.roleJa, lines: m.linesJa };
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
  return [];
}
