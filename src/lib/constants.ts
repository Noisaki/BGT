import type {
  AchievementItem,
  AvatarDecoration,
  CapsuleItem,
  EvalGame,
  PageId,
  ProjectStatus,
  RoleTier,
} from './types';

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyC_GwObfNO_j2IlhQQh6oFBRMR1Gx4lSNI',
  authDomain: 'bgt-temp.firebaseapp.com',
  databaseURL: 'https://bgt-temp-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'bgt-temp',
  storageBucket: 'bgt-temp.firebasestorage.app',
  messagingSenderId: '1066764262020',
  appId: '1:1066764262020:web:f5c3341f087ba0ff7480d1',
  measurementId: 'G-QKF6J2T8T5',
};

export const SITE_HOST = 'bgt-duz.pages.dev';
export const SITE_URL = `https://${SITE_HOST}/`;

export const DISCORD_CLIENT_ID = '1333105049286606950';
export const DISCORD_REDIRECT_URI = SITE_URL;
export const DISCORD_SCOPE = 'identify guilds.members.read';
export const DISCORD_GUILD_ID = '561512623116386304';
export const DISCORD_API = 'https://discord.com/api/v10';
export const VOTE_ADMIN_ROLE_ID = '1388417035842748506';

export const GOOGLE_FORM_ACTION =
  'https://docs.google.com/forms/d/e/1FAIpQLSfsO1BKiFPDVUhSJo-LrsCPP7I0bTSEHRPAiCO3qQA_3k7u6Q/formResponse';
export const GOOGLE_FORM_ENTRIES = {
  game: 'entry.1291974658',
  q1: 'entry.1009499701',
  q2: 'entry.1063055141',
  q3: 'entry.1066530576',
  q4: 'entry.1917282137',
  praise: 'entry.1323886645',
  fix: 'entry.1758010456',
} as const;

export const OFFICIAL_LINKS = {
  itch: 'https://ben-the-game-translator.itch.io/',
  x: 'https://x.com/Benzielovely',
  discord: 'https://discord.gg/xCvMpAcR74',
  promptPayName: 'นาย เบญจพล',
} as const;

// Exact localStorage keys preserved from original BGT app
export const STORAGE_KEYS = {
  cursed: 'bgt_horror_cursed_v4',
  curseCount: 'bgt_horror_count_v4',
  horrorTier: 'bgt_horror_tier',
  secretHorrorUnlocked: 'bgt_secret_horror_unlocked',
  curseKingUnlocked: 'bgt_curse_king_unlocked',
  cheerCount: 'bgt_cheer_hearts_v2',
  discordToken: 'bgt_discord_token_v1',
  discordState: 'bgt_discord_oauth_state',
  discordMemberCachePrefix: 'bgt_discord_member_cache_v1_',
  darkMode: 'bgt_dark_mode',
  genkiFx: 'bgt_genki_fx',
  genkiSfx: 'bgt_genki_sfx',
  siteLang: 'bgt_site_lang_v1',
  xmasBag: 'bgt_xmas_bag_v1',
  xmasCraftEnd: 'bgt_xmas_craft_end_v1',
  xmasElfTsPrefix: 'bgt_xmas_elf_ts_',
  acMysteryPrefix: 'bgt_ac_mystery_tier_',
  ckReloads: 'bgt_ck_reloads_v1',
  xmasTheme: 'bgt_xmas_theme_v1',
  bgmEnabled: 'bgt_bgm_enabled_v1',
  bgmTrack: 'bgt_bgm_track_v1',
  lowRatingStrikes: 'bgt_low_rating_strikes_v1',
  protoCorrupted: 'bgt_proto_corrupted_v1',
  quizQuestions: 'bgt_quiz_questions_v1',
  quizLeaderboard: 'bgt_quiz_leaderboard_v1',
  quizSettings: 'bgt_quiz_settings_v1',
  quizReports: 'bgt_quiz_reports_v1',
  quizDailyDone: 'bgt_quiz_daily_done_v1',
  evalCooldowns: 'bgt_eval_cooldowns_v1',
} as const;

export const DEFAULT_THAI_MOD_HUB = {
  title: 'Thai Mod Hub',
  subtitle: 'ตัวโหลดเกมแปลไทยอัตโนมัติ (PC & มือถือ)',
  description:
    'รวมทุกเกมแปลไทยฟรีไว้ในที่เดียว ติดตั้งและอัปเดตแพตช์ภาษาไทยอัตโนมัติทั้งบน Windows, macOS, Linux และ Android ไม่ต้องโหลดแยกทีละเกมอีกต่อไป',
  version: 'v2.4.2',
  pcUrl: 'https://github.com/Noisaki/thai-mod-hub-assets/releases/download/v2.4.2/Thai_Mod_Hub.exe',
  mobileUrl: 'https://github.com/Noisaki/thai-mod-hub-assets/releases/download/v2.4.2/Thai_Mod_Hub_Android.apk',
  cover: '',
} as const;

export const CURSED_TITLES = [
  '∅ [666] บัญชีที่ถูกลบ',
  '▓▒░ ARCHIVE #000 • ผู้เฝ้าดูรอยร้าว',
] as const;

export const QUIZ_FAN_TITLES = {
  1: '🏆 แฟนตัวยงอันดับ 1 BGT',
  2: '🥈 แฟนตัวยงอันดับ 2 BGT',
  3: '🥉 แฟนตัวยงอันดับ 3 BGT',
} as const;

export const PROFILE_BG_PRESETS: {
  id: string;
  label: string;
  className: string;
}[] = [
  { id: 'none', label: 'มาตรฐาน BGT', className: '' },
  { id: 'xmas_frost', label: '❄️ เหมันต์คริสต์มาส', className: 'bg-gradient-to-br from-sky-950/90 via-slate-900/90 to-rose-950/75 text-white border-sky-300/40' },
  { id: 'forest_mint', label: '🌲 ป่ามรกต BGT', className: 'bg-gradient-to-br from-emerald-950/90 via-teal-950/85 to-slate-900/90 text-white border-emerald-400/35' },
  { id: 'sunset_fox', label: '🦊 อาทิตย์อัสดง', className: 'bg-gradient-to-br from-amber-950/85 via-orange-950/85 to-rose-950/85 text-white border-amber-400/35' },
  { id: 'sakura_night', label: '🌸 ซากุระราตรี', className: 'bg-gradient-to-br from-fuchsia-950/85 via-purple-950/85 to-slate-950/90 text-white border-pink-400/35' },
  { id: 'crimson_exe', label: '▓▒░ สัญญาณขาด #000', className: 'bg-gradient-to-br from-red-950/95 via-zinc-950 to-black text-rose-100 border-rose-500/50' },
];

export const POINT_UNIT = '💠';
export const POINT_NAME = 'ผลึก BGT';
export const DAILY_FARM_CAP = 2000;
export const GACHA_COIN_COST = 100;
export const DEV_HEART_COST = 25;

export const LOY_KRATHONG_END_MS = new Date('2026-12-01T23:59:59+07:00').getTime();
export const XMAS_START_MS = LOY_KRATHONG_END_MS + 1;
export const XMAS_END_MS = new Date('2027-01-05T23:59:59+07:00').getTime();

export type CommunityRankKey = 'member' | 'vip' | 'admin';

export interface CommunityTitleOption {
  id: string;
  title: string;
  minRank: CommunityRankKey;
  en: string;
  ja: string;
  ko: string;
  zh: string;
}

export const COMMUNITY_TITLES: CommunityTitleOption[] = [
  // สมาชิก BGT (ใช้ได้ฟรีทุกคน)
  { id: 'member_bgt', title: '✨ สมาชิก BGT', minRank: 'member', en: '✨ BGT Member', ja: '✨ BGTメンバー', ko: '✨ BGT 멤버', zh: '✨ BGT 成员' },
  { id: 'member_reader', title: '📖 นักอ่านเกมแปลไทย', minRank: 'member', en: '📖 Thai Game Reader', ja: '📖 タイ語ゲーム読者', ko: '📖 태국어 게임 독자', zh: '📖 泰语游戏读者' },
  { id: 'member_fox', title: '🦊 ลูกจิ้งจอก BGT', minRank: 'member', en: '🦊 BGT Fox Cub', ja: '🦊 BGT子狐', ko: '🦊 BGT 아기 여우', zh: '🦊 BGT 小狐狸' },
  // ผู้สนับสนุน (VIP / Donator)
  { id: 'vip_supporter', title: '💖 ผู้สนับสนุน BGT', minRank: 'vip', en: '💖 BGT Supporter', ja: '💖 BGTサポーター', ko: '💖 BGT 서포터', zh: '💖 BGT 支持者' },
  { id: 'vip_guardian', title: '👑 ผู้พิทักษ์ VIP', minRank: 'vip', en: '👑 VIP Guardian', ja: '👑 VIPガーディアン', ko: '👑 VIP 가디언', zh: '👑 VIP 守护者' },
  { id: 'vip_gold', title: '🌟 ผู้ร่วมจารึกทองคำ', minRank: 'vip', en: '🌟 Golden Patron', ja: '🌟 ゴールド支援者', ko: '🌟 골든 후원자', zh: '🌟 黄金赞助者' },
  // แอดมิน / ผู้แปล (Admin / Translator)
  { id: 'admin_translator', title: '✍️ นักแปล BGT', minRank: 'admin', en: '✍️ BGT Translator', ja: '✍️ BGT翻訳者', ko: '✍️ BGT 번역가', zh: '✍️ BGT 译者' },
  { id: 'admin_creator', title: '🌌👑 ผู้สร้างจักรวาล BGT', minRank: 'admin', en: '🌌👑 BGT Creator', ja: '🌌👑 BGTクリエイター', ko: '🌌👑 BGT 크리에이터', zh: '🌌👑 BGT 创作者' },
];

export const ROLE_TIERS: RoleTier[] = [
  { tier: 99, id: VOTE_ADMIN_ROLE_ID, name: '🌌👑 แอดมิน / ผู้แปล BGT', short: 'แอดมิน / ผู้แปล', need: 'ทีมแปลและผู้ดูแล' },
  { tier: 4, id: '1548678245992628315', name: '👑 ผู้สนับสนุน VIP', short: 'ผู้สนับสนุน VIP', need: '1,000 บาท' },
  { tier: 3, id: '1418677630202286253', name: '💖 ผู้สนับสนุน VIP', short: 'ผู้สนับสนุน VIP', need: '500 บาท' },
  { tier: 2, id: '1484865657467043941', name: '📜 ผู้สนับสนุน VIP', short: 'ผู้สนับสนุน VIP', need: '300 บาท' },
  { tier: 1, id: '1388418421959561220', name: '🦴 ผู้สนับสนุน VIP', short: 'ผู้สนับสนุน VIP', need: 'ผู้สนับสนุน / VIP' },
  { tier: -1, id: '1388418227524079841', name: '✨ สมาชิก BGT', short: 'สมาชิก BGT', need: 'สมาชิกชุมชน' },
  { tier: 0, id: '', name: '✨ สมาชิก BGT', short: 'สมาชิก BGT', need: 'ล็อกอินผ่าน Discord / Google / Facebook' },
];

export const GAMES_LIST: EvalGame[] = [
  { name: '[VN] Tavern of Spear', tag: 'VN', img: 'images/tavern.jpg' },
  { name: '[VN] Promises to Keep', tag: 'VN', img: 'images/promises.jpg' },
  { name: '[RPG] Grove', tag: 'RPG', img: 'images/grove.jpg' },
  { name: '[VN] Arches', tag: 'VN', img: 'images/arches.jpg' },
  { name: '[VN] Echo', tag: 'VN', img: 'images/echo.jpg' },
  { name: '[VN] 2 Hours', tag: 'VN', img: 'images/2hours.jpg' },
  { name: "[VN] Temptation's Ballad", tag: 'VN', img: 'images/temptation.jpg' },
  { name: '[VN] Repeat', tag: 'VN', img: 'images/repeat.jpg' },
  { name: '[VN] Do Not Kill Me Jacob Extra', tag: 'VN', img: 'images/jacob.jpg' },
  { name: '[VN] After Class', tag: 'VN', img: 'images/afterclass.jpg' },
  { name: '[VN] Flaming Flagon', tag: 'VN', img: 'images/flagon.jpg' },
  { name: '[VN] The Smoke Room', tag: 'VN', img: 'images/smoke.jpg' },
];

export interface LegacyItchEvalGame extends EvalGame {
  itchUrl: string;
}

export const LEGACY_ITCH_EVAL_GAMES: LegacyItchEvalGame[] = [
  { name: '[VN] the-smoke-room (Thai Ver.)', tag: 'VN', img: 'images/smoke.jpg', itchUrl: OFFICIAL_LINKS.itch },
  { name: '[VN] Arches-1.0 (Thai Ver.)', tag: 'VN', img: 'images/arches.jpg', itchUrl: OFFICIAL_LINKS.itch },
  { name: '[VN] Echo 1.01 (Thai Ver.)', tag: 'VN', img: 'images/echo.jpg', itchUrl: OFFICIAL_LINKS.itch },
  { name: '[VN] 2 Hours (Thai Ver.)', tag: 'VN', img: 'images/2hours.jpg', itchUrl: OFFICIAL_LINKS.itch },
  { name: '[VN] Promises to Keep (Thai Ver.)', tag: 'VN', img: 'images/promises.jpg', itchUrl: OFFICIAL_LINKS.itch },
  { name: "[VN] Temptation's Ballad (Thai Ver.)", tag: 'VN', img: 'images/temptation.jpg', itchUrl: OFFICIAL_LINKS.itch },
  { name: '[VN] Repeat Visual Novel (Thai Ver.)', tag: 'VN', img: 'images/repeat.jpg', itchUrl: OFFICIAL_LINKS.itch },
  { name: '[VN] Do Not Kill Me Jacob extra TH (Thai Ver.)', tag: 'VN', img: 'images/jacob.jpg', itchUrl: OFFICIAL_LINKS.itch },
];

export const LEVEL_TITLES: { minLv: number; title: string }[] = [
  { minLv: 1, title: '🌱 ลูกจิ้งจอกฝึกหัด' },
  { minLv: 3, title: '🍂 นักสำรวจป่าน้อย' },
  { minLv: 5, title: '🐾 นักเดินทางอุ้งเท้านุ่ม' },
  { minLv: 8, title: '📖 นักอ่านหน้าใหม่' },
  { minLv: 10, title: '☕ นักชงกาแฟยามดึก' },
  { minLv: 15, title: '🌙 ผู้เฝ้าหน้าจอยามค่ำคืน' },
  { minLv: 20, title: '🕯️ ผู้จุดไฟแห่งแรงบันดาลใจ' },
  { minLv: 25, title: '🪶 ผู้ช่วยตรวจอักษร' },
  { minLv: 30, title: '⚔️ ทหารอาสาแห่ง BGT' },
  { minLv: 35, title: '🏹 พลธนูส่งกำลังใจ' },
  { minLv: 40, title: '🛡️ อัศวินผู้พิทักษ์คำแปล' },
  { minLv: 45, title: '⚜️ อัศวินเกียรติยศ' },
  { minLv: 50, title: '🎖️ แม่ทัพกองกำลังหัวใจ' },
  { minLv: 60, title: '🌊 ผู้คุมกระแสแห่งศรัทธา' },
  { minLv: 70, title: '💎 ขุนนางแห่งวิหารอักษร' },
  { minLv: 75, title: '🔮 จอมเวทแห่งถ้อยคำ' },
  { minLv: 80, title: '🌌 นักปราชญ์ใต้แสงดาว' },
  { minLv: 90, title: '🦅 ผู้พิทักษ์หอคอยนิรันดร์' },
  { minLv: 100, title: '👑 ราชวงศ์แห่งกำลังใจ' },
  { minLv: 110, title: '💜 อัครมหาเสนาบดี' },
  { minLv: 120, title: '🗡️ ราชองครักษ์อเมทิสต์' },
  { minLv: 130, title: '🌸 จักรพรรดินี/จักรพรรดิซากุระ' },
  { minLv: 140, title: '🎀 ผู้ร่ายมนต์สีชมพู' },
  { minLv: 150, title: '🏰 ราชาแห่งอาณาจักร' },
  { minLv: 160, title: '🌹 ขุนศึกกุหลาบเพลิง' },
  { minLv: 170, title: '🩸 ราชันทับทิมสีชาด' },
  { minLv: 185, title: '🔥 เจ้าแห่งเปลวเพลิงหัวใจ' },
  { minLv: 200, title: '👑 จักรพรรดิทองคำ' },
  { minLv: 225, title: '☀️ มหาราชาแห่งรุ่งอรุณ' },
  { minLv: 250, title: '⚡ มหาจักรพรรดิอัสนี' },
  { minLv: 275, title: '🐉 ราชันมังกรทองคำ' },
  { minLv: 300, title: '🌟 เทพพิทักษ์แห่งดวงดาว' },
  { minLv: 350, title: '🌋 เทพเพลิงโลกันตร์' },
  { minLv: 400, title: '☄️ มหาเทพอุกกาบาต' },
  { minLv: 450, title: '🔱 จ้าวแห่งตำนานโบราณ' },
  { minLv: 500, title: '🌌 เทพเจ้าผู้สร้างกาแล็กซี' },
  { minLv: 600, title: '🏆 ราชันแห่งเอกภพ' },
  { minLv: 700, title: '🌀 ผู้บัญชาการมิติ' },
  { minLv: 800, title: '🪐 เจ้าแห่งพหุจักรวาล' },
  { minLv: 900, title: '🌠 มหาเทพนิรันดร์' },
  { minLv: 1000, title: '✨ ผู้รังสรรค์กฎแห่งจักรวาล' },
  { minLv: 1250, title: '🌈 จิตวิญญาณแห่งแสงรุ้ง' },
  { minLv: 1500, title: '♾️ ตัวตนเหนือกาลเวลา' },
  { minLv: 1750, title: '👁️ ผู้เฝ้ามองทุกสรรพสิ่ง' },
  { minLv: 2000, title: '👑🔥 พระเจ้าสูงสุดแห่ง BGT' },
];

export const AVATAR_DECORATIONS: AvatarDecoration[] = [
  { id: 'none', name: 'ไม่ใส่กรอบ', rarity: 'common', rarityLabel: 'MEMBER', reqText: 'สมาชิก BGT (ใช้ได้ฟรี)', svg: '' },
  {
    id: 'fox_ears',
    name: '🦊 หูจิ้งจอก BGT',
    rarity: 'common',
    rarityLabel: 'MEMBER',
    reqText: 'สมาชิก BGT (ใช้ได้ฟรี)',
    svg: `<svg viewBox="0 0 100 100"><g class="deco-wiggle"><polygon points="15,35 20,6 39,23" fill="#fb923c" stroke="#9a3412" stroke-width="2.2" stroke-linejoin="round"/><polygon points="20,30 22,12 34,23" fill="#ffedd5"/><polygon points="85,35 80,6 61,23" fill="#fb923c" stroke="#9a3412" stroke-width="2.2" stroke-linejoin="round"/><polygon points="80,30 78,12 66,23" fill="#ffedd5"/></g><circle cx="50" cy="50" r="41" fill="none" stroke="#fdba74" stroke-width="2.5"/></svg>`,
  },
  {
    id: 'sakura',
    name: '🌸 กลีบซากุระ',
    rarity: 'common',
    rarityLabel: 'MEMBER',
    reqText: 'สมาชิก BGT (ใช้ได้ฟรี)',
    svg: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="41" fill="none" stroke="#f9a8d4" stroke-width="2.6"/><g class="deco-spin"><path d="M50,4 Q55,9 50,14 Q45,9 50,4 Z" fill="#fbcfe8" stroke="#ec4899" stroke-width="1"/><path d="M96,50 Q91,55 86,50 Q91,45 96,50 Z" fill="#fbcfe8" stroke="#ec4899" stroke-width="1"/><path d="M50,96 Q45,91 50,86 Q55,91 50,96 Z" fill="#fbcfe8" stroke="#ec4899" stroke-width="1"/><path d="M4,50 Q9,45 14,50 Q9,55 4,50 Z" fill="#fbcfe8" stroke="#ec4899" stroke-width="1"/></g></svg>`,
  },
  {
    id: 'xmas',
    name: '🎄 พวงมาลัยคริสต์มาส',
    rarity: 'rare',
    rarityLabel: 'MEMBER',
    reqText: 'สมาชิก BGT (ใช้ได้ฟรี)',
    svg: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="41.5" fill="none" stroke="#15803d" stroke-width="4.5" stroke-dasharray="10 3"/><circle cx="50" cy="50" r="41.5" fill="none" stroke="#22c55e" stroke-width="2" stroke-dasharray="4 9"/><polygon class="deco-float" points="50,1 53.5,9.5 62,9.5 55,14.5 57.5,23 50,18 42.5,23 45,14.5 38,9.5 46.5,9.5" fill="#fde047" stroke="#b45309" stroke-width="1.2"/><circle cx="21" cy="79" r="3.8" fill="#ef4444" stroke="#fef08a" stroke-width="1"/><circle cx="79" cy="79" r="3.8" fill="#ef4444" stroke="#fef08a" stroke-width="1"/><circle cx="50" cy="91.5" r="4.2" fill="#dc2626" stroke="#fde047" stroke-width="1.2"/></svg>`,
  },
  {
    id: 'cyber',
    name: '⚡ ไซเบอร์นีออน',
    rarity: 'epic',
    rarityLabel: 'MEMBER',
    reqText: 'สมาชิก BGT (ใช้ได้ฟรี)',
    svg: `<svg viewBox="0 0 100 100"><g class="deco-cosmic"><circle cx="50" cy="50" r="41" fill="none" stroke="#38bdf8" stroke-width="2.6"/><g class="deco-spin-fast"><circle cx="50" cy="50" r="45.5" fill="none" stroke="#a855f7" stroke-width="2.8" stroke-dasharray="22 10 6 10"/></g><g class="deco-spin-rev"><circle cx="50" cy="50" r="38" fill="none" stroke="#22d3ee" stroke-width="1.4" stroke-dasharray="8 16"/></g></g></svg>`,
  },
  {
    id: 'fire',
    name: '🔥 เพลิงคริมสัน',
    rarity: 'epic',
    rarityLabel: 'MEMBER',
    reqText: 'สมาชิก BGT (ใช้ได้ฟรี)',
    svg: `<svg viewBox="0 0 100 100"><defs><linearGradient id="fireGrad" x1="0%" y1="100%" x2="0%" y2="0%"><stop offset="0%" stop-color="#dc2626"/><stop offset="55%" stop-color="#f97316"/><stop offset="100%" stop-color="#fde047"/></linearGradient></defs><g class="deco-fire"><circle cx="50" cy="50" r="41.5" fill="none" stroke="url(#fireGrad)" stroke-width="4"/><path d="M12,64 Q4,46 17,32 Q14,48 23,55 Z" fill="#ef4444"/><path d="M88,64 Q96,46 83,32 Q86,48 77,55 Z" fill="#ef4444"/><path d="M38,93 Q50,76 62,93 Q50,87 38,93 Z" fill="#facc15"/><g class="deco-spin"><circle cx="22" cy="18" r="2.2" fill="#fde047"/><circle cx="78" cy="20" r="2" fill="#fb923c"/><circle cx="84" cy="74" r="2.2" fill="#fde047"/></g></g></svg>`,
  },
  {
    id: 'cursed',
    name: '▓ [666] สัญญาณขาด I',
    rarity: 'epic',
    rarityLabel: 'LEGACY',
    reqText: 'กรอบเก่า (ยกเลิกเงื่อนไขแล้ว)',
    isSecret: true,
    svg: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="41.5" fill="none" stroke="#991b1b" stroke-width="2.4" stroke-dasharray="18 4 6 4"/><circle cx="50" cy="50" r="44.5" fill="none" stroke="#27272a" stroke-width="1.2" stroke-dasharray="2 5"/><path d="M10,20 L10,10 L20,10 M80,10 L90,10 L90,20 M90,80 L90,90 L80,90 M20,90 L10,90 L10,80" fill="none" stroke="#dc2626" stroke-width="1.8"/><rect x="34" y="85" width="32" height="10" rx="1.5" fill="#09090b" stroke="#991b1b" stroke-width="1"/><text x="50" y="92.8" text-anchor="middle" fill="#f87171" font-size="6.8" font-weight="700" font-family="monospace" letter-spacing="1.2">666</text></svg>`,
  },
  {
    id: 'cursed_2',
    name: '∅ บันทึกสูญหาย II',
    rarity: 'legendary',
    rarityLabel: 'VOID LOG II',
    reqText: 'เข้าถึงแฟ้ม #000 ระดับ 2',
    isSecret: true,
    svg: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="41.5" fill="none" stroke="#52525b" stroke-width="2.6" stroke-dasharray="24 5 2 5"/><g class="deco-spin-rev"><circle cx="50" cy="50" r="45.2" fill="none" stroke="#b91c1c" stroke-width="1.5" stroke-dasharray="14 8 3 8"/></g><line x1="6" y1="50" x2="15" y2="50" stroke="#ef4444" stroke-width="1.6"/><line x1="85" y1="50" x2="94" y2="50" stroke="#ef4444" stroke-width="1.6"/><rect x="38" y="3" width="24" height="11" rx="1.5" fill="#09090b" stroke="#7f1d1d" stroke-width="1"/><text x="50" y="11.2" text-anchor="middle" fill="#fecaca" font-size="8.2" font-weight="700" font-family="monospace">∅</text><rect x="34" y="86" width="32" height="10" rx="1.5" fill="#09090b" stroke="#71717a" stroke-width="1"/><text x="50" y="93.6" text-anchor="middle" fill="#e4e4e7" font-size="6.2" font-weight="700" font-family="monospace" letter-spacing="1">ERR</text></svg>`,
  },
  {
    id: 'cursed_3',
    name: '▒░ รอยร้าวสัญญาณ III',
    rarity: 'limited',
    rarityLabel: 'STATIC III',
    reqText: 'เข้าถึงแฟ้ม #000 ระดับ 3',
    isSecret: true,
    svg: `<svg viewBox="0 0 100 100"><circle cx="49" cy="50" r="41.5" fill="none" stroke="#dc2626" stroke-width="1.8" stroke-dasharray="16 6 8 4" opacity="0.85"/><circle cx="51" cy="50" r="41.5" fill="none" stroke="#0891b2" stroke-width="1.4" stroke-dasharray="12 10 4 8" opacity="0.65"/><g class="deco-spin"><circle cx="50" cy="50" r="46" fill="none" stroke="#f4f4f5" stroke-width="1" stroke-dasharray="3 9"/></g><path d="M12,18 L18,12 M88,18 L82,12 M12,82 L18,88 M88,82 L82,88" stroke="#ef4444" stroke-width="1.8"/><rect x="6" y="46" width="8" height="2" fill="#ef4444"/><rect x="86" y="52" width="8" height="2" fill="#06b6d4"/><rect x="32" y="86" width="36" height="10" rx="1.5" fill="#09090b" stroke="#dc2626" stroke-width="1"/><text x="50" y="93.6" text-anchor="middle" fill="#fca5a5" font-size="6.2" font-weight="700" font-family="monospace" letter-spacing="1.2">#000</text></svg>`,
  },
  {
    id: 'cursed_4',
    name: '█ USER_666 // NO_SIGNAL',
    rarity: 'mythic',
    rarityLabel: 'NO SIGNAL',
    reqText: 'รอดพ้นแฟ้ม #000 ครบ 4 ระดับ',
    isSecret: true,
    svg: `<svg viewBox="0 0 100 100"><defs><linearGradient id="vhs666" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#09090b"/><stop offset="40%" stop-color="#991b1b"/><stop offset="72%" stop-color="#e4e4e7"/><stop offset="100%" stop-color="#06b6d4"/></linearGradient></defs><circle cx="50" cy="50" r="41.5" fill="none" stroke="url(#vhs666)" stroke-width="3.2" stroke-dasharray="22 3 5 3"/><g class="deco-spin-fast"><circle cx="50" cy="50" r="46" fill="none" stroke="#dc2626" stroke-width="1.4" stroke-dasharray="10 6 2 6"/></g><g class="deco-spin-rev"><circle cx="50" cy="50" r="38" fill="none" stroke="#e4e4e7" stroke-width="0.9" stroke-dasharray="4 12" opacity="0.65"/></g><rect x="2" y="42" width="6" height="1.8" fill="#ef4444"/><rect x="92" y="56" width="6" height="1.8" fill="#22d3ee"/><rect x="28" y="2" width="44" height="9.5" rx="1.5" fill="#09090b" stroke="#dc2626" stroke-width="1"/><text x="50" y="9" text-anchor="middle" fill="#fecaca" font-size="5.6" font-weight="700" font-family="monospace" letter-spacing="0.8">NO_SIGNAL</text><rect x="31" y="88" width="38" height="9.5" rx="1.5" fill="#09090b" stroke="#a1a1aa" stroke-width="1"/><text x="50" y="95" text-anchor="middle" fill="#ffffff" font-size="6.1" font-weight="700" font-family="monospace" letter-spacing="1.1">USER_666</text></svg>`,
  },
  {
    id: 'curse_king',
    name: '▓▒░ ARCHIVE #000',
    rarity: 'mythic',
    rarityLabel: 'ARCHIVE #000',
    reqText: 'ปิดผนึกแฟ้มต้องห้าม #000 สำเร็จ',
    isSecret: true,
    svg: `<svg viewBox="0 0 100 100"><defs><linearGradient id="arch000" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#09090b"/><stop offset="32%" stop-color="#7f1d1d"/><stop offset="56%" stop-color="#ef4444"/><stop offset="82%" stop-color="#f4f4f5"/><stop offset="100%" stop-color="#52525b"/></linearGradient></defs><circle cx="50" cy="50" r="41.5" fill="none" stroke="#09090b" stroke-width="4.4"/><circle cx="50" cy="50" r="41.5" fill="none" stroke="url(#arch000)" stroke-width="2.4" stroke-dasharray="20 4 4 4"/><g class="deco-spin-rev"><circle cx="50" cy="50" r="46.2" fill="none" stroke="#dc2626" stroke-width="1.5" stroke-dasharray="12 5 2 5"/></g><g class="deco-pulse"><path d="M9,22 L9,9 L22,9 M78,9 L91,9 L91,22 M91,78 L91,91 L78,91 M22,91 L9,91 L9,78" fill="none" stroke="#f4f4f5" stroke-width="1.6" opacity="0.85"/></g><rect x="26" y="1" width="48" height="10" rx="1.5" fill="#09090b" stroke="#ef4444" stroke-width="1.1"/><text x="50" y="8.4" text-anchor="middle" fill="#fecaca" font-size="6.1" font-weight="700" font-family="monospace" letter-spacing="1.1">ARCHIVE</text><rect x="28" y="88.5" width="44" height="10" rx="1.5" fill="#09090b" stroke="#f4f4f5" stroke-width="1"/><text x="50" y="95.8" text-anchor="middle" fill="#ffffff" font-size="6.3" font-weight="700" font-family="monospace" letter-spacing="1.2">#000•666</text></svg>`,
  },
  {
    id: 'celestial',
    name: '👑 มงกุฎผู้พิทักษ์ VIP',
    rarity: 'legendary',
    rarityLabel: 'VIP',
    reqText: 'ผู้สนับสนุน / VIP',
    svg: `<svg viewBox="0 0 100 100"><defs><linearGradient id="vipGold" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#fffbeb"/><stop offset="35%" stop-color="#fde047"/><stop offset="70%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b45309"/></linearGradient></defs><g class="deco-divine"><path d="M12,56 Q-2,44 6,28 Q12,38 18,40 Q8,30 16,20 Q18,32 24,36" fill="url(#vipGold)" stroke="#92400e" stroke-width="1.1"/><path d="M88,56 Q102,44 94,28 Q88,38 82,40 Q92,30 84,20 Q82,32 76,36" fill="url(#vipGold)" stroke="#92400e" stroke-width="1.1"/><circle cx="50" cy="50" r="41.5" fill="none" stroke="url(#vipGold)" stroke-width="3.8"/><g class="deco-spin"><circle cx="50" cy="50" r="46" fill="none" stroke="#fef08a" stroke-width="1.8" stroke-dasharray="5 7"/><polygon points="50,1 53,5 50,9 47,5" fill="#fffbeb"/><polygon points="50,91 53,95 50,99 47,95" fill="#fde047"/></g><g class="deco-float"><polygon points="31,17 37,4 45,12 50,2 55,12 63,4 69,17" fill="url(#vipGold)" stroke="#92400e" stroke-width="1.5" stroke-linejoin="round"/><circle cx="50" cy="11" r="2.6" fill="#38bdf8" stroke="#fff" stroke-width="0.8"/><circle cx="39" cy="13" r="1.8" fill="#f43f5e"/><circle cx="61" cy="13" r="1.8" fill="#f43f5e"/></g></g></svg>`,
  },
  {
    id: 'krathong_supreme',
    name: '🪷✨ กรอบบัวทอง VIP',
    rarity: 'legendary',
    rarityLabel: 'VIP',
    reqText: 'ผู้สนับสนุน / VIP',
    svg: `<svg viewBox="0 0 100 100"><defs><linearGradient id="lkSuperGold" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#fffbeb"/><stop offset="30%" stop-color="#fde047"/><stop offset="65%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#ec4899"/></linearGradient></defs><g class="deco-divine"><circle cx="50" cy="50" r="42" fill="none" stroke="url(#lkSuperGold)" stroke-width="4.2"/><g class="deco-spin"><circle cx="50" cy="50" r="47" fill="none" stroke="#fde047" stroke-width="1.6" stroke-dasharray="4 6"/><path d="M50,0 Q56,9 50,15 Q44,9 50,0 Z" fill="#f472b6" stroke="#fef08a" stroke-width="1"/><path d="M50,100 Q56,91 50,85 Q44,91 50,100 Z" fill="#f472b6" stroke="#fef08a" stroke-width="1"/><path d="M0,50 Q9,44 15,50 Q9,56 0,50 Z" fill="#f472b6" stroke="#fef08a" stroke-width="1"/><path d="M100,50 Q91,44 85,50 Q91,56 100,50 Z" fill="#f472b6" stroke="#fef08a" stroke-width="1"/></g><g class="deco-float"><path d="M33,17 L41,8 L50,14 L59,8 L67,17 Q50,22 33,17 Z" fill="#16a34a" stroke="#fef08a" stroke-width="1.2"/><path d="M39,16 L45,6 L50,13 L55,6 L61,16 Z" fill="#ec4899" stroke="#fbcfe8" stroke-width="0.9"/><rect x="48.2" y="4" width="3.6" height="10" rx="1.2" fill="#fffbeb"/><path class="lk-flame" d="M50,-4 Q55,2 50,7 Q45,2 50,-4 Z" fill="#fde047"/></g></g></svg>`,
  },
  {
    id: 'admin_cosmic',
    name: '🌌👑 จักรพรรดิจักรวาล BGT',
    rarity: 'mythic',
    rarityLabel: 'ADMIN',
    reqText: 'เฉพาะแอดมิน / ผู้แปล',
    svg: `<svg viewBox="0 0 100 100"><defs><linearGradient id="admGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#38bdf8"/><stop offset="33%" stop-color="#a855f7"/><stop offset="66%" stop-color="#ec4899"/><stop offset="100%" stop-color="#fde047"/></linearGradient></defs><g class="deco-cosmic"><circle cx="50" cy="50" r="42" fill="none" stroke="url(#admGrad)" stroke-width="4.5"/><g class="deco-spin-fast"><circle cx="50" cy="50" r="46.5" fill="none" stroke="#fde047" stroke-width="2" stroke-dasharray="16 8 4 8"/></g><g class="deco-spin-rev"><circle cx="50" cy="50" r="38" fill="none" stroke="#f472b6" stroke-width="1.6" stroke-dasharray="6 10"/></g><g class="deco-float"><polygon points="29,16 36,2 44,11 50,0 56,11 64,2 71,16" fill="url(#admGrad)" stroke="#fef08a" stroke-width="1.6" stroke-linejoin="round"/><circle cx="50" cy="10" r="3" fill="#ffffff" stroke="#38bdf8" stroke-width="1"/></g></g></svg>`,
  },
  {
    id: 'admin_fox_cyber',
    name: '🦊🔥 หูจิ้งจอกไซเบอร์ BGT',
    rarity: 'mythic',
    rarityLabel: 'ADMIN',
    reqText: 'เฉพาะแอดมิน / ผู้แปล',
    isSecret: false,
    image: './frames/bgt_fox_cyber.png',
    imageClassName: 'bgt-fox-cyber-frame',
    svg: '',
  },
  {
    id: 'quiz_fan_1',
    name: '🏆 จักรพรรดิแฟนตัวยง #1',
    rarity: 'mythic',
    rarityLabel: 'TOP #1 FAN',
    reqText: 'ครองอันดับ 1 ตารางคะแนน Quiz (โดนแซงคืนกรอบอัตโนมัติ)',
    svg: `<svg viewBox="0 0 100 100"><defs><linearGradient id="qf1Gold" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#fffbeb"/><stop offset="30%" stop-color="#fde047"/><stop offset="65%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b45309"/></linearGradient></defs><g class="deco-divine"><circle cx="50" cy="50" r="41.5" fill="none" stroke="url(#qf1Gold)" stroke-width="4.8"/><g class="deco-spin"><circle cx="50" cy="50" r="46.5" fill="none" stroke="#fef08a" stroke-width="1.8" stroke-dasharray="8 6 2 6"/><polygon points="50,0 53,6 50,10 47,6" fill="#fffbeb"/><polygon points="50,90 53,94 50,100 47,94" fill="#fde047"/><polygon points="0,50 6,47 10,50 6,53" fill="#fde047"/><polygon points="90,50 94,47 100,50 94,53" fill="#fffbeb"/></g><path d="M11,64 Q4,50 10,34 Q14,43 18,46 Q10,55 15,67" fill="url(#qf1Gold)" stroke="#92400e" stroke-width="1.1"/><path d="M89,64 Q96,50 90,34 Q86,43 82,46 Q90,55 85,67" fill="url(#qf1Gold)" stroke="#92400e" stroke-width="1.1"/><g class="deco-float"><polygon points="28,17 34,4 43,12 50,0 57,12 66,4 72,17" fill="url(#qf1Gold)" stroke="#92400e" stroke-width="1.5" stroke-linejoin="round"/><circle cx="50" cy="11" r="3" fill="#ef4444" stroke="#fef08a" stroke-width="1"/><circle cx="38" cy="13" r="2" fill="#38bdf8" stroke="#fff" stroke-width="0.6"/><circle cx="62" cy="13" r="2" fill="#38bdf8" stroke="#fff" stroke-width="0.6"/></g><circle cx="50" cy="91.5" r="7" fill="#b45309" stroke="#fef08a" stroke-width="1.4"/><text x="50" y="94.5" text-anchor="middle" fill="#fffbeb" font-size="8.5" font-weight="900" font-family="sans-serif">1</text></g></svg>`,
  },
  {
    id: 'quiz_fan_2',
    name: '🥈 ปีกเงินแฟนตัวยง #2',
    rarity: 'legendary',
    rarityLabel: 'TOP #2 FAN',
    reqText: 'ครองอันดับ 2 ตารางคะแนน Quiz (โดนแซงคืนกรอบอัตโนมัติ)',
    svg: `<svg viewBox="0 0 100 100"><defs><linearGradient id="qf2Silver" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#f8fafc"/><stop offset="35%" stop-color="#cbd5e1"/><stop offset="70%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#64748b"/></linearGradient></defs><g class="deco-cosmic"><circle cx="50" cy="50" r="41.5" fill="none" stroke="url(#qf2Silver)" stroke-width="4.2"/><g class="deco-spin-rev"><circle cx="50" cy="50" r="46" fill="none" stroke="#bae6fd" stroke-width="1.8" stroke-dasharray="12 6 3 6"/></g><path d="M12,56 Q0,44 9,26 Q14,38 20,42 Q12,32 18,22 Q19,35 24,39" fill="url(#qf2Silver)" stroke="#334155" stroke-width="1"/><path d="M88,56 Q100,44 91,26 Q86,38 80,42 Q88,32 82,22 Q81,35 76,39" fill="url(#qf2Silver)" stroke="#334155" stroke-width="1"/><g class="deco-float"><polygon points="50,1 57,10 50,17 43,10" fill="#e0f2fe" stroke="#0284c7" stroke-width="1.4"/><polygon points="35,14 40,7 45,14" fill="#cbd5e1" stroke="#475569" stroke-width="0.9"/><polygon points="65,14 60,7 55,14" fill="#cbd5e1" stroke="#475569" stroke-width="0.9"/></g><circle cx="50" cy="91.5" r="6.8" fill="#334155" stroke="#bae6fd" stroke-width="1.4"/><text x="50" y="94.5" text-anchor="middle" fill="#f8fafc" font-size="8.2" font-weight="900" font-family="sans-serif">2</text></g></svg>`,
  },
  {
    id: 'quiz_fan_3',
    name: '🥉 เพลิงสำริดแฟนตัวยง #3',
    rarity: 'epic',
    rarityLabel: 'TOP #3 FAN',
    reqText: 'ครองอันดับ 3 ตารางคะแนน Quiz (โดนแซงคืนกรอบอัตโนมัติ)',
    svg: `<svg viewBox="0 0 100 100"><defs><linearGradient id="qf3Bronze" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#ffedd5"/><stop offset="35%" stop-color="#fb923c"/><stop offset="70%" stop-color="#c2410c"/><stop offset="100%" stop-color="#7c2d12"/></linearGradient></defs><g class="deco-fire"><circle cx="50" cy="50" r="41.5" fill="none" stroke="url(#qf3Bronze)" stroke-width="4"/><g class="deco-spin"><circle cx="50" cy="50" r="45.8" fill="none" stroke="#fdba74" stroke-width="1.6" stroke-dasharray="10 8"/></g><path d="M13,62 Q4,48 15,34 Q14,47 22,52 Z" fill="url(#qf3Bronze)" stroke="#7c2d12" stroke-width="0.9"/><path d="M87,62 Q96,48 85,34 Q86,47 78,52 Z" fill="url(#qf3Bronze)" stroke="#7c2d12" stroke-width="0.9"/><g class="deco-float"><polygon points="39,14 45,5 50,11 55,5 61,14" fill="url(#qf3Bronze)" stroke="#ffedd5" stroke-width="1.2" stroke-linejoin="round"/></g><circle cx="50" cy="91.5" r="6.8" fill="#7c2d12" stroke="#fdba74" stroke-width="1.4"/><text x="50" y="94.5" text-anchor="middle" fill="#ffedd5" font-size="8.2" font-weight="900" font-family="sans-serif">3</text></g></svg>`,
  },
  {
    id: 'ac_frame_1',
    name: '🖱️ นีออนคลิกเกอร์',
    rarity: 'rare',
    rarityLabel: 'SECRET',
    reqText: '???',
    isSecret: true,
    svg: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="41" fill="none" stroke="#22c55e" stroke-width="2.8" stroke-dasharray="10 4"/><g class="deco-spin"><circle cx="50" cy="50" r="45.5" fill="none" stroke="#4ade80" stroke-width="1.4" stroke-dasharray="4 10"/></g><polygon points="75,70 88,75 82,79 86,86 82,88 78,81 74,85" fill="#4ade80" stroke="#052e16" stroke-width="1.4"/></svg>`,
  },
  {
    id: 'ac_frame_2',
    name: '🦾 พลาสมาโฮโลแกรม',
    rarity: 'epic',
    rarityLabel: 'SECRET',
    reqText: '???',
    isSecret: true,
    svg: `<svg viewBox="0 0 100 100"><defs><linearGradient id="acHoloGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#38bdf8"/><stop offset="50%" stop-color="#a855f7"/><stop offset="100%" stop-color="#22d3ee"/></linearGradient></defs><g class="deco-spin-fast"><circle cx="50" cy="50" r="42" fill="none" stroke="url(#acHoloGrad)" stroke-width="3.2" stroke-dasharray="22 8 6 8"/></g><g class="deco-spin-rev"><circle cx="50" cy="50" r="46" fill="none" stroke="#c084fc" stroke-width="1.8" stroke-dasharray="14 14"/></g></svg>`,
  },
  {
    id: 'ac_frame_3',
    name: '💎 วงแหวนทองออบซิเดียน',
    rarity: 'legendary',
    rarityLabel: 'VIP',
    reqText: 'ผู้สนับสนุน / VIP',
    isSecret: false,
    svg: `<svg viewBox="0 0 100 100"><defs><linearGradient id="acGoldObs" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#78350f"/></linearGradient></defs><circle cx="50" cy="50" r="41.5" fill="none" stroke="#18181b" stroke-width="5"/><g class="deco-pulse"><circle cx="50" cy="50" r="41.5" fill="none" stroke="url(#acGoldObs)" stroke-width="2.6"/></g><g class="deco-spin"><circle cx="50" cy="50" r="46" fill="none" stroke="#fbbf24" stroke-width="1.5" stroke-dasharray="3 7"/></g></svg>`,
  },
  {
    id: 'ac_frame_4',
    name: '💎👑 จักรพรรดินิ้วเพชร',
    rarity: 'mythic',
    rarityLabel: 'SECRET',
    reqText: '???',
    isSecret: true,
    svg: `<svg viewBox="0 0 100 100"><defs><linearGradient id="acGodGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#fef08a"/><stop offset="30%" stop-color="#ec4899"/><stop offset="65%" stop-color="#8b5cf6"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient></defs><g class="deco-pulse"><circle cx="50" cy="50" r="41.5" fill="none" stroke="url(#acGodGrad)" stroke-width="4"/></g><g class="deco-spin"><circle cx="50" cy="50" r="46.5" fill="none" stroke="#fef08a" stroke-width="1.6" stroke-dasharray="5 5"/></g><polygon points="34,15 40,4 50,12 60,4 66,15" fill="url(#acGodGrad)" stroke="#fef08a" stroke-width="1.6" stroke-linejoin="round"/></svg>`,
  },
];

export const BGT_ACHIEVEMENTS: AchievementItem[] = [
  { id: 'first_checkin', icon: '🐾', title: 'ก้าวแรกสู่บ้าน BGT', desc: 'เช็กอินรายวันครบ 1 วัน', reward: 100, rarity: 'common', secret: false },
  { id: 'streak_7', icon: '🌟', title: 'แฟนพันธุ์แท้ 7 วัน', desc: 'เช็กอินสะสมครบ 7 วัน', reward: 300, rarity: 'rare', secret: false },
  { id: 'streak_30', icon: '🗓️', title: 'ตำนานผู้เฝ้าบ้าน 30 วัน', desc: 'เช็กอินสะสมครบ 30 วัน', reward: 800, rarity: 'epic', secret: false },
  { id: 'lv_20', icon: '🕯️', title: 'ผู้จุดไฟแห่งแรงบันดาลใจ', desc: 'สะสมหัวใจจนถึง Lv.20 ขึ้นไป', reward: 150, rarity: 'common', secret: false },
  { id: 'lv_50', icon: '🎖️', title: 'แม่ทัพกองกำลังหัวใจ', desc: 'สะสมหัวใจจนถึง Lv.50 ขึ้นไป', reward: 300, rarity: 'rare', secret: false },
  { id: 'lv_100', icon: '👑', title: 'ราชวงศ์แห่งกำลังใจ', desc: 'สะสมหัวใจจนถึง Lv.100 ขึ้นไป', reward: 600, rarity: 'epic', secret: false },
  { id: 'softcap_farmer', icon: '⚡', title: 'ฟาร์มจนนิ้วล็อก', desc: 'ฟาร์มแต้มกดหัวใจแตะขีดจำกัดสูงสุดของวัน (2,000+)', reward: 200, rarity: 'epic', secret: false },
  { id: 'first_eval', icon: '📝', title: 'นักวิจารณ์มือใหม่', desc: 'ส่งแบบประเมินคุณภาพเกมแปลไทยครั้งแรก', reward: 150, rarity: 'common', secret: false },
  { id: 'first_vote', icon: '🔥', title: 'เสียงนี้เพื่อเกมที่รัก', desc: 'ใช้ผลึก BGT โหวตเกมหรือขอเกมครั้งแรก', reward: 100, rarity: 'common', secret: false },
  { id: 'wish_maker', icon: '✨', title: 'นักล่าเกมแปลไทย', desc: 'เสนอชื่อเกมที่อยากให้แปลใน Wish Board', reward: 150, rarity: 'common', secret: false },
  { id: 'dev_supporter', icon: '🤝', title: 'ผู้ส่งพลังใจผู้สร้าง', desc: 'ส่งกำลังใจหรือคอมเมนต์ให้ผู้พัฒนาต้นฉบับ', reward: 150, rarity: 'common', secret: false },
  { id: 'over_quota_vote', icon: '💎', title: 'สายเปย์แต้มตัวจริง', desc: 'ทุ่มโหวตเกมเกินโควต้าราคาปกติในวันเดียว (6+)', reward: 150, rarity: 'rare', secret: false },
  { id: 'event_loykrathong', icon: '🪷', title: 'ผู้ร่วมลอยกระทง 2026', desc: 'เข้าร่วมกิจกรรมลอยกระทง 2026', reward: 200, rarity: 'rare', secret: false },
  { id: 'event_xmas', icon: '🎄', title: 'ซานต้าแห่ง BGT 2026', desc: 'เข้าร่วมกิจกรรมคริสต์มาส 2026', reward: 200, rarity: 'rare', secret: false },
  { id: 'vip_patron', icon: '🎁', title: 'ผู้พิทักษ์แห่ง BGT', desc: 'สนับสนุนทีมแปลหรือผู้พัฒนาต้นฉบับ', reward: 500, rarity: 'epic', secret: false },
  { id: 'ws_craft_10', icon: '🧝', title: 'เอลฟ์ขยันขันแข็ง', desc: 'ผลิตและแจกของขวัญคริสต์มาสครบ 10 กล่อง', reward: 150, rarity: 'common', secret: false },
  { id: 'ws_craft_100', icon: '🏭', title: 'ผู้จัดการโรงงานของขวัญ', desc: 'ผลิตและแจกของขวัญคริสต์มาสครบ 100 กล่อง', reward: 400, rarity: 'rare', secret: false },
  { id: 'ws_max_speed', icon: '⚡', title: 'มือไวระดับ 3 วินาที!', desc: 'อัปเกรดโรงงานจนเวลาผลิตตันที่ 3 วินาที (Lv.25)', reward: 1200, rarity: 'epic', secret: false },
  { id: 'ws_hit_epic', icon: '💜', title: 'กล่องคริสตัลนำโชค', desc: 'สุ่มแจกได้กล่องคุณภาพ EPIC (+400 💠)', reward: 300, rarity: 'rare', secret: false },
  { id: 'ws_hit_leg', icon: '👑', title: 'ซานต้าทองคำมาโปรด', desc: 'สุ่มแจกได้กล่องคุณภาพ LEGENDARY (+2,000 💠)', reward: 800, rarity: 'epic', secret: false },
  { id: 'ws_hit_myth', icon: '🌈', title: 'ปาฏิหาริย์ 0.01% (MYTHIC)', desc: 'สุ่มได้กล่องจักรวาลทองคำ 0.01% (+10,000 💠)!', reward: 3000, rarity: 'secret', secret: false },
  { id: 'secret_curse_1', icon: '∅', title: 'บัญชีที่ถูกลบ [666]', desc: 'ค้นพบสัญญาณผิดปกติของแฟ้ม #000', reward: 200, rarity: 'secret', secret: true },
  { id: 'secret_reload_5', icon: '▓', title: 'โหลดซ้ำไม่ได้ลบมัน...', desc: 'รีเฟรชหน้าเว็บเกิน 5 ครั้งจนแฟ้ม #000 รั่วซึม', reward: 300, rarity: 'secret', secret: true },
  { id: 'secret_curse_king', icon: '░', title: 'ผู้ปิดผนึกแฟ้ม #000', desc: 'แก้ปริศนาและปิดผนึก ARCHIVE #000 สำเร็จ', reward: 500, rarity: 'secret', secret: true },
];

export const CAPSULE_POOL: CapsuleItem[] = [
  { id: 'jackpot', group: 'more', ballCls: 'rainbow', badge: '100K', name: 'ลูกบอลจักรวาล JACKPOT', pts: 100000, weight: 0.02 },
  { id: 'ssr', group: 'more', ballCls: 'gold', badge: 'SSR', name: 'ลูกบอลทองคำ SSR', pts: 10000, weight: 0.08 },
  { id: 'sr', group: 'more', ballCls: 'purple', badge: 'SR', name: 'ลูกบอลอเมทิสต์ SR', pts: 5000, weight: 0.2 },
  { id: 'r_plus', group: 'more', ballCls: 'cyan', badge: 'R+', name: 'ลูกบอลคริสตัล R+', pts: 300, weight: 4.7 },
  { id: 'r', group: 'more', ballCls: 'green', badge: 'R', name: 'ลูกบอลมรกต R', pts: 150, weight: 15.0 },
  { id: 'n_60', group: 'less', ballCls: 'blue', badge: 'N+', name: 'ลูกบอลคืนทุน 60%', pts: 60, weight: 25.0 },
  { id: 'n_30', group: 'less', ballCls: 'blue', badge: 'N', name: 'ลูกบอลคืนทุน 30%', pts: 30, weight: 25.0 },
  { id: 'salt', group: 'lose', ballCls: 'gray', badge: 'SALT', name: 'ลูกบอลผงเกลือ', pts: 0, weight: 30.0 },
];

export const PROFIT_TIER_IDS = ['jackpot', 'ssr', 'sr', 'r_plus', 'r'];

export const BANNED_WORDS = [
  'ควย', 'เหี้ย', 'สัส', 'เย็ด', 'หี', 'แตด', 'มึง', 'กู',
  'ฆ่าตัวตาย', 'ข่มขืน', 'นาซี', 'nazi', 'porn',
];

export const WORKSHOP_CONSTANTS = {
  MAX_EXP_FOR_3S: 500,
  EXP_BUY_STEP: 20,
  EXP_BUY_COST: 400,
  BAG_COSTS: [300, 500, 800, 1200, 1800],
  LUCK_COSTS: [400, 700, 1100, 1600, 2200],
  ELF_SPEED_COSTS: [500, 900, 1500, 2200, 3200],
  ELF_COUNT_COSTS: [600, 1100, 1800, 2600, 3800],
  INBOX_DAILY_CAP: 20,
};

export const HORROR_ROLE_TIERS = [
  { tier: 1, cls: '', name: '▓ [666] สัญญาณขาด I' },
  { tier: 2, cls: 'horror-t2', name: '∅ บันทึกสูญหาย II' },
  { tier: 3, cls: 'horror-t3', name: '▒░ รอยร้าวสัญญาณ III' },
  { tier: 4, cls: 'horror-t4', name: '█ USER_666 // NO_SIGNAL' },
  { tier: 5, cls: 'horror-t5', name: '▓▒░ ARCHIVE #000 • ผู้เฝ้าดูรอยร้าว' },
];

export const HORROR_ROUNDS_CONFIG = [
  {
    round: 1,
    eyes: 3,
    title: 'นี่ผมดูแย่ขนาดนั้นเลยเหรอ...',
    sub: 'ให้ 1 ดาวทุกข้อโดยไม่บอกเหตุผลสักคำ... ผมตั้งใจแปลแทบตายเลยนะ',
    confess: 'ผมขอโทษที่ให้ 1 ดาว',
  },
  {
    round: 2,
    eyes: 5,
    title: 'คุณกลับมาทำร้ายผมอีกแล้ว...',
    sub: 'ครั้งที่แล้วยังไม่พอใจอีกเหรอครับ... ทำไมถึงใจร้ายกับผมจัง',
    confess: 'ผมผิดไปแล้วครับ จะไม่ทำอีกแล้ว',
  },
  {
    round: 3,
    eyes: 7,
    title: 'BGT.EXE // ความพยายามของผมมันไร้ค่าสินะ',
    sub: 'คุณตั้งใจแกล้งผมใช่ไหม... เสียงในหัวผมมันเริ่มดังขึ้นเรื่อยๆ แล้วนะ',
    confess: 'ผมเสียใจที่ทำให้คนแปลต้องเสียใจ',
  },
  {
    round: 4,
    eyes: 9,
    title: 'FINAL_CURSE.EXE // ครั้งที่ 4 แล้วนะ...',
    sub: 'ไม่เหลืออะไรให้พังแล้วครับ... กดปิดดวงตาทั้งหมดแล้วสารภาพผิดเป็นครั้งสุดท้ายซะ',
    confess: 'ผมขอโทษจากใจจริง ยกโทษให้ผมด้วยเถอะนะ',
  },
];

export const HORROR_FLASH_LINES = [
  '👁️ ผมยังมองคุณอยู่...',
  '🩸 1 ดาว... แค่นี้เองเหรอ',
  'ทำไมไม่บอกผมดีๆ ล่ะครับ...',
  'BGT.EXE // NOT RESPONDING',
  'ผมตั้งใจแปลตั้งหลายคืนนะ...',
  'คุณไม่รู้สึกผิดบ้างเลยเหรอ...',
  '...ถ้าปฏิเสธคำสารภาพ แล้วตะโกนออกมา (!)',
  '👁️ !ทษโขอไม่ ...',
];

export const PROTO_SPRITES = {
  idle: 'images/proto_idle.png',
  blink: 'images/proto_blink.png',
  talk: 'images/proto_talk.png',
  blush: 'images/proto_blush.png',
  cheer: 'images/proto_cheer.png',
} as const;

export const PROTO_PAGE_SCRIPTS: Record<PageId, { role: string; lines: string[] }> = {
  home: {
    role: 'ผู้ช่วยหน้าหลัก',
    lines: [
      'ยินดีต้อนรับสู่ BGT ครับ! เลื่อนลงไปกดเช็กอินรายวันและกดหัวใจสะสม 💠 ผลึก BGT ได้เลย~',
      'ด้านบนมีคลังเกมแปลไทยฟรีบน itch.io กดสลับแท็บดูเกมยอดนิยมหรือกดถูกใจได้เลยนะ!',
      'ลองดูแท่นเกียรติยศ Top 3 ด้านล่างสิครับ ใครจะเป็นอันดับ 1 ประจำเว็บกันนะ~ 🤖✨',
      'จิ้มที่ตัวผมได้นะ แต่... อย่าจิ้มบ่อยล่ะ เดี๋ยวระบบระบายความร้อนทำงานหนัก! 💙',
      'ยิ่งลงทุน 💠 ผลึก BGT ดันเกมเยอะ ยิ่งมีสิทธิ์ขึ้นแท่น Top 3 สายเปย์ดันเกมประจำเว็บด้วยนะ! 🔥🤖',
    ],
  },
  projects: {
    role: 'ฝ่ายติดตามงานแปล',
    lines: [
      'หน้านี้คือสถานะงานแปลไทยทั้งหมดครับ ดูเปอร์เซ็นต์ความคืบหน้าได้แบบเรียลไทม์เลย!',
      "กดปุ่ม '🔥 รอเล่น!' เพื่อส่งกำลังใจให้ทีมแปล หรือกดดูตัวอย่างคำแปลกับใบอนุญาตได้นะ",
      'ใช้ช่องค้นหาหรือปุ่มกรองด้านบนเพื่อหาเกมที่ปล่อยแล้ว (100%) ได้ทันทีครับ 📚✨',
    ],
  },
  updates: {
    role: 'ผู้สื่อข่าว Devlog',
    lines: [
      'แวะมาเช็กข่าวอัปเดตและบันทึกการพัฒนาของเกมโปรดได้ที่หน้านี้นะ~',
      'หน้านี้รวมข่าวสารและบันทึกการพัฒนาจากผู้พัฒนาเกมบน itch.io แยกตามรายเกมแบบชัดเจนเลยครับ!',
      'กดปุ่มกรองด้านบนเพื่อดูอัปเดตเฉพาะเกมที่สนใจได้เลยครับ 📰✨',
    ],
  },
  vote: {
    role: 'พิธีกรกระดานขอเกม',
    lines: [
      'เกมพวกนี้คะแนนนำอยู่ครับ~! อยากให้เกมไหนขึ้นมาติด Top 3 กดโหวตดันอันดับได้เลย!',
      "ไม่เจอเกมที่อยากเล่น กดปุ่ม '+ ขอเกมใหม่' ด้านบนได้เลย ใส่แค่ชื่อกับรูปปกก็โพสต์ได้แล้ว",
      'ยิ่งลงทุน 💠 ผลึก BGT ดันเกมเยอะ ยิ่งมีสิทธิ์ขึ้นแท่น Top 3 สายเปย์ดันเกมประจำเว็บด้วยนะ! 🔥🤖',
    ],
  },
  rank: {
    role: 'ผู้ประกาศอันดับ',
    lines: [
      'ยินดีต้อนรับสู่กระดานจัดอันดับ Real-time! รวมสุดยอดผู้สนับสนุนและนักส่งหัวใจไว้ที่นี่ครับ',
      'ลองเอาเมาส์ชี้หรือแตะที่ชื่อเพื่อนๆ เพื่อดูการ์ดโปรไฟล์ กรอบรูป และตู้โชว์อชีฟเม้นได้นะ!',
      'มีบันทึกผลอันดับกิจกรรมลอยกระทง 2026 เก็บไว้เป็นเกียรติยศถาวรด้วยครับ 🏆✨',
    ],
  },
  eval: {
    role: 'ฝ่ายรับแบบประเมิน',
    lines: [
      'เล่นเกมแปลไทยจบแล้ว มาให้คะแนนและติชมได้ที่หน้านี้เลยครับ ทุกความเห็นมีค่ามาก!',
      'ส่งแบบประเมินครั้งแรกปลดล็อกอชีฟเม้นและรับโบนัส +100 💠 ผลึก BGT ด้วยนะ 📝',
      'กระซิบเบาๆ... อย่าเผลอกด 1 ดาวทุกข้อโดยไม่พิมพ์เหตุผลล่ะ เดี๋ยวระบบจะแปลกๆ นะ... 👀',
    ],
  },
  donate: {
    role: 'ฝ่ายดูแลผู้สนับสนุน',
    lines: [
      'เกมแปลไทยทุกเกมเปิดให้เล่นฟรี 100% ครับ หากอยากเลี้ยงกาแฟทีมแปลสแกน QR ด้านข้างได้เลย',
      'ไม่ต้องมี Discord ก็รับยศได้! แค่กดปุ่มแนบสลิปหน้าเว็บ แอดมินตรวจแล้วรับยศอัตโนมัติทันที 🎁',
      'ยอดโดเนทสะสมทบกันได้เรื่อยๆ เพื่อเลื่อนยศถาวรและรับโบนัสผลึก BGT รายวันเพิ่มด้วยนะ!',
    ],
  },
  dev: {
    role: 'ทูตสัมพันธ์ผู้พัฒนา',
    lines: [
      'หน้านี้รวมรายชื่อผู้พัฒนาเกมต้นฉบับที่อนุญาตให้แปลไทยครับ แวะไปกดใจหรือคอมเมนต์ให้กำลังใจได้นะ!',
      'คอมเมนต์ให้กำลังใจผู้พัฒนาครั้งแรกของวัน รับโบนัส +100 💠 ผลึก BGT ฟรีเลยครับ 🤝',
      'ถ้าโดเนทสนับสนุนผู้พัฒนาต้นฉบับแล้วส่งสลิปใน Discord จะได้รับยศพิเศษสุดอลังการด้วยนะ ✨',
    ],
  },
  quiz: {
    role: 'พิธีกรควิซเกม BGT',
    lines: [
      'ยินดีต้อนรับสู่มินิเกมทายปริศนาเกมครับ! มีครบทั้ง 3 โหมดหลัก: ตัวละคร, เสียงเพลง และฉาก/พื้นหลัง พร้อมโหมดท้าทายมัดรวม (Endless) 🎮',
      'ยิ่งตอบไวและใช้คำใบ้น้อยเท่าไหร่ ยิ่งได้โบนัสคะแนนสูงขึ้นไปติดอันดับบน Leaderboard เลยนะ!',
      'เลือกระดับง่าย (2×2), ปานกลาง (4×4) หรือยาก (6×6) แล้วมาทดสอบความจำเกมกันได้เลย 💙',
    ],
  },
};

export const PROTO_BLUSH_LINES = [
  'บี๊บ—! จิ้มทำไมครับ เขินนะ เซ็นเซอร์ร้อนหมดแล้ว >///< 💙',
  'งื้ออ~ อย่าจิ้มแก้มสิครับ หน้าจอผมขึ้นสีชมพูแล้วนะ! 😳✨',
  'ระบบตรวจพบการแกล้ง! ฮะๆ จักจี้นะครับ ไปดูเนื้อหาต่อเร็ว~ ///>///<///',
];

export const PROTO_CHEER_LINES = [
  'กดเลย! กดเลย! พลังกำลังพุ่งปรี๊ดเลยครับ! ⚡🔥',
  'รัวอีก! รัวอีก! แว่น LED ผมสว่างจ้าแล้ว! 😎✨',
  'สู้เขาครับ! นิ้วเทพมาก อย่าเพิ่งหยุดนะ! 🦾💥',
  'โอ้โห คอมโบเดือดจัด! อัดพลังเข้าไปอีกครับ! 🚀💙',
];

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { label: string; badgeCls: string }
> = {
  translating: { label: '✍️ กำลังแปล', badgeCls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30' },
  qc: { label: '🔍 ตรวจคำ / QC', badgeCls: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30' },
  testing: { label: '🧪 ทดสอบบั๊ก', badgeCls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30' },
  updating: { label: '🔄 กำลังอัปเดต', badgeCls: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30' },
  paused: { label: '⏸️ พักชั่วคราว', badgeCls: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30' },
  completed: { label: '🏁 เสร็จแล้ว (Completed)', badgeCls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35' },
  released: { label: '✅ เสร็จแล้ว 100%', badgeCls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' },
  updated: { label: '✨ อัปเดตล่าสุด', badgeCls: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30' },
};
