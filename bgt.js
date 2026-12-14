/* =========================================================================
   BGT CORE ENGINE (bgt.js)
   Firebase, Auth, Roles, 12-Tier Levels, Avatar Frames, Achievements,
   Hover Card, Genkidama Soft-Cap, PROTO-AI FM Synth & Admin Tools
   ========================================================================= */

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCROagwknWFSWuQen0zva0WEa_gb3vPlNU",
  authDomain: "benzie-e1cee.firebaseapp.com",
  databaseURL: "https://benzie-e1cee-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "benzie-e1cee",
  storageBucket: "benzie-e1cee.firebasestorage.app",
  messagingSenderId: "571478413749",
  appId: "1:571478413749:web:cf4d53483669cd81f7c9fc"
};

const DISCORD_CLIENT_ID = "1333105049286606950";
const DISCORD_REDIRECT_URI = "https://noisaki.github.io/BGT/";
const DISCORD_GUILD_ID = "561512623116386304";
const VOTE_ADMIN_ROLE_ID = "1388417035842748506";
const DISCORD_API = "https://discord.com/api/v10";

const POINT_UNIT = "💠";
const DAILY_FARM_CAP = 2000;
const LOY_KRATHONG_END_MS = new Date("2026-11-26T23:59:59.999+07:00").getTime();
const XMAS_START_MS = LOY_KRATHONG_END_MS + 1;
const XMAS_END_MS = new Date("2027-01-05T23:59:59.999+07:00").getTime();

const ROLE_TIERS = [
  { tier: 99, id: VOTE_ADMIN_ROLE_ID,    name: "🌌👑 『 ผู้สร้างจักรวาล BGT 』 ✨" },
  { tier: 4,  id: "1548678245992628315", name: "👑 『 ภาคีผู้พิทักษ์นิรันดร์ 』" },
  { tier: 3,  id: "1418677630202286253", name: "💖 『 ผู้พิทักษ์หัวใจ 』" },
  { tier: 2,  id: "1484865657467043941", name: "📜 『 ผู้ร่วมจารึก 』" },
  { tier: 1,  id: "1388418421959561220", name: "🦴 『 ผู้สนับสนุนทั่วไป 』" },
  { tier: -1, id: "1388418227524079841", name: "『🦊』สมาชิก" },
  { tier: 0,  id: "",                    name: "✨ สมาชิกชุมชน BGT" }
];

const BGT_GAMES = [
  { name: "[VN] Tavern of Spear",          tag: "VN",  img: "images/tavern.jpg" },
  { name: "[VN] Promises to Keep",         tag: "VN",  img: "images/promises.jpg" },
  { name: "[RPG] Grove",                   tag: "RPG", img: "images/grove.jpg" },
  { name: "[VN] Arches",                   tag: "VN",  img: "images/arches.jpg" },
  { name: "[VN] Echo",                     tag: "VN",  img: "images/echo.jpg" },
  { name: "[VN] 2 Hours",                  tag: "VN",  img: "images/2hours.jpg" },
  { name: "[VN] Temptation's Ballad",      tag: "VN",  img: "images/temptation.jpg" },
  { name: "[VN] Repeat",                   tag: "VN",  img: "images/repeat.jpg" },
  { name: "[VN] Do Not Kill Me Jacob Extra", tag: "VN", img: "images/jacob.jpg" },
  { name: "[VN] After Class",              tag: "VN",  img: "images/afterclass.jpg" },
  { name: "[VN] Flaming Flagon",           tag: "VN",  img: "images/flagon.jpg" },
  { name: "[VN] The Smoke Room",           tag: "VN",  img: "images/smoke.jpg" }
];

const BGM_PLAYLIST = [
  { name: "เพลงคริสต์มาส 🎄", src: "images/bgm1.mp3" }
];

const LEVEL_TITLES = [
  { minLv: 1,    title: "🌱 ลูกจิ้งจอกฝึกหัด" },
  { minLv: 5,    title: "🐾 นักเดินทางอุ้งเท้านุ่ม" },
  { minLv: 10,   title: "☕ นักชงกาแฟยามดึก" },
  { minLv: 20,   title: "🕯️ ผู้จุดไฟแห่งแรงบันดาลใจ" },
  { minLv: 30,   title: "⚔️ ทหารอาสาแห่ง BGT" },
  { minLv: 50,   title: "🎖️ แม่ทัพกองกำลังหัวใจ" },
  { minLv: 75,   title: "🔮 จอมเวทแห่งถ้อยคำ" },
  { minLv: 100,  title: "👑 ราชวงศ์แห่งกำลังใจ" },
  { minLv: 160,  title: "🌹 ขุนศึกกุหลาบเพลิง" },
  { minLv: 200,  title: "👑 จักรพรรดิทองคำ" },
  { minLv: 300,  title: "🌟 เทพพิทักษ์แห่งดวงดาว" },
  { minLv: 500,  title: "🌌 เทพเจ้าผู้สร้างกาแล็กซี" },
  { minLv: 1000, title: "✨ ผู้รังสรรค์กฎแห่งจักรวาล" },
  { minLv: 2000, title: "👑🔥 พระเจ้าสูงสุดแห่ง BGT" }
];

const HORROR_ROLE_TIERS = [
  { tier: 1, cls: "",            name: "🩸 คำสาป 1 ดาว" },
  { tier: 2, cls: "horror-t2",   name: "👁️‍🗨️ คำสาป 2 ดาว" },
  { tier: 3, cls: "horror-t3",   name: "💀🩸 คำสาป 3 ดาว" },
  { tier: 4, cls: "horror-t4",   name: "👁️🩸 BGT.EXE 4 ดาว" },
  { tier: 5, cls: "horror-king", name: "👑👁️ 『 ราชาคำสาป 』" }
];

const AUTO_CLICK_MYSTERY_TIERS = [
  { tier: 1, minSec: 300,  cls: "ac-tier-1", name: "🖱️ สงสารปุ่มเมาส์บ้างเถอะ" },
  { tier: 2, minSec: 600,  cls: "ac-tier-2", name: "🦾 นิ้วนี้มีใบรับประกันศูนย์" },
  { tier: 3, minSec: 1800, cls: "ac-tier-3", name: "💸 ค่าไฟเดือนนี้ใครเป็นคนจ่าย" },
  { tier: 4, minSec: 3600, cls: "ac-tier-4", name: "💎👑 มหาเทพนิ้วเพชร" }
];

const BGT_ACHIEVEMENTS = [
  { id: "first_checkin",  icon: "🐾", title: "ก้าวแรกสู่บ้าน BGT",       desc: "เช็กอินครบ 1 วัน",                   reward: 100,  rarity: "common" },
  { id: "streak_7",       icon: "🌟", title: "แฟนพันธุ์แท้ 7 วัน",        desc: "เช็กอินสะสม 7 วัน",                  reward: 300,  rarity: "rare" },
  { id: "lv_20",          icon: "🕯️", title: "ผู้จุดไฟแรงบันดาลใจ",      desc: "ถึง Lv.20 ขึ้นไป",                   reward: 150,  rarity: "common" },
  { id: "lv_50",          icon: "🎖️", title: "แม่ทัพหัวใจ",              desc: "ถึง Lv.50 ขึ้นไป",                   reward: 300,  rarity: "rare" },
  { id: "lv_100",         icon: "👑", title: "ราชวงศ์แห่งกำลังใจ",        desc: "ถึง Lv.100 ขึ้นไป",                  reward: 600,  rarity: "epic" },
  { id: "softcap_farmer", icon: "⚡", title: "ฟาร์มจนนิ้วล็อก",           desc: "ฟาร์มครบ 2,000 แต้ม/วัน",            reward: 200,  rarity: "epic" },
  { id: "first_eval",     icon: "📝", title: "นักวิจารณ์มือใหม่",         desc: "ส่งแบบประเมินครั้งแรก",              reward: 150,  rarity: "common" },
  { id: "first_vote",     icon: "🔥", title: "เสียงเพื่อเกมที่รัก",        desc: "โหวต/ดันเกมครั้งแรก",                reward: 100,  rarity: "common" },
  { id: "wish_maker",     icon: "✨", title: "นักล่าเกมแปลไทย",           desc: "ขอเกมใน Wish Board",                 reward: 150,  rarity: "common" },
  { id: "dev_supporter",  icon: "🤝", title: "พลังใจผู้สร้าง",            desc: "ส่งใจหรือเม้นให้ผู้พัฒนา",            reward: 150,  rarity: "common" },
  { id: "event_xmas",     icon: "🎄", title: "ซานต้าแห่ง BGT",            desc: "ร่วมกิจกรรมคริสต์มาส",               reward: 200,  rarity: "rare" },
  { id: "vip_patron",     icon: "🎁", title: "ผู้พิทักษ์แห่ง BGT",        desc: "สนับสนุนทีมแปลหรือผู้พัฒนา",          reward: 500,  rarity: "epic" },
  { id: "s1_heart_top3",  icon: "💖", title: "ตำนาน SS1 Top 3",          desc: "ติด Top 3 นักส่งหัวใจ SS1",          reward: 1000, rarity: "secret" },
  { id: "secret_curse_1", icon: "🩸", title: "ผู้ต้องคำสาป 1 ดาว",        desc: "ค้นพบความลับในแบบประเมิน",           reward: 200,  rarity: "secret", secret: true },
  { id: "secret_curse_king", icon: "👑", title: "ผู้พิชิตราชาคำสาป",      desc: "จบเส้นทางลับราชาคำสาป",              reward: 500,  rarity: "secret", secret: true }
];

const AVATAR_DECORATIONS = [
  { id: "none", name: "ไม่ใส่กรอบ", rarityLabel: "BASIC", reqText: "เริ่มต้น", svg: "" },
  {
    id: "fox_ears", name: "🦊 หูจิ้งจอก BGT", rarityLabel: "COMMON", reqText: "เช็กอิน 1 วัน",
    svg: `
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="41.5" fill="none" stroke="#fb923c" stroke-width="3.4"/>
        <g class="deco-wiggle">
          <path d="M13,37 Q15,10 21,5 Q33,12 40,23 Z" fill="#fb923c" stroke="#7c2d12" stroke-width="1.8"/>
          <path d="M87,37 Q85,10 79,5 Q67,12 60,23 Z" fill="#fb923c" stroke="#7c2d12" stroke-width="1.8"/>
        </g>
      </svg>`
  },
  {
    id: "sakura", name: "🌸 กลีบซากุระ", rarityLabel: "COMMON", reqText: "เช็กอิน 3 วัน",
    svg: `
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="41.5" fill="none" stroke="#f472b6" stroke-width="3.2"/>
        <g class="d6-spin-slow">
          <circle cx="50" cy="50" r="45.5" fill="none" stroke="#fbcfe8" stroke-width="1.4" stroke-dasharray="10 10"/>
          <path d="M50,2 C54,7 54,12 50,15 C46,12 46,7 50,2 Z" fill="#fbcfe8"/>
          <path d="M50,98 C54,93 54,88 50,85 C46,88 46,93 50,98 Z" fill="#fbcfe8"/>
        </g>
      </svg>`
  },
  {
    id: "xmas", name: "🎄 คริสต์มาส", rarityLabel: "RARE", reqText: "เช็กอิน 5 วัน",
    svg: `
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="42" fill="none" stroke="#15803d" stroke-width="5"/>
        <circle cx="50" cy="50" r="46" fill="none" stroke="#fde047" stroke-width="1.3" stroke-dasharray="4 8" class="d6-spin-rev"/>
        <polygon class="deco-float" points="50,0 53.5,8.5 62.5,8.5 55.2,14 58,22.5 50,17.2 42,22.5 44.8,14 37.5,8.5 46.5,8.5" fill="#fde047"/>
      </svg>`
  },
  {
    id: "cyber", name: "⚡ ไซเบอร์นีออน", rarityLabel: "EPIC", reqText: "เช็กอิน 7 วัน",
    svg: `
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="41" fill="none" stroke="#38bdf8" stroke-width="2.8"/>
        <circle cx="50" cy="50" r="45.8" fill="none" stroke="#a855f7" stroke-width="2.6" stroke-dasharray="20 8 5 8" class="d6-spin-mid"/>
      </svg>`
  },
  {
    id: "fire", name: "🔥 เพลิงโลกันตร์", rarityLabel: "EPIC", reqText: "ถึง Lv.20",
    svg: `
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="41.5" fill="none" stroke="#ef4444" stroke-width="4.2"/>
        <circle cx="50" cy="50" r="46" fill="none" stroke="#fde047" stroke-width="1.5" stroke-dasharray="10 14" class="d6-spin-mid"/>
      </svg>`
  },
  {
    id: "cursed", name: "🩸 คำสาป 1 ดาว", rarityLabel: "SECRET", reqText: "ปลดล็อกยศลับ",
    svg: `
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="41.5" fill="none" stroke="#7f1d1d" stroke-width="4.4"/>
        <circle cx="50" cy="50" r="45.8" fill="none" stroke="#ef4444" stroke-width="1.8" stroke-dasharray="12 6" class="d6-spin-rev"/>
        <g class="curse-king-eye">
          <ellipse cx="50" cy="9" rx="10" ry="5.5" fill="#090000" stroke="#ef4444" stroke-width="1.6"/>
          <circle cx="50" cy="9" r="2.8" fill="#ef4444"/>
        </g>
      </svg>`
  },
  {
    id: "curse_king", name: "👑👁️ ราชาคำสาป", rarityLabel: "TRUE CURSE", reqText: "???", isSecret: true,
    svg: `
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="41.5" fill="none" stroke="#dc2626" stroke-width="5"/>
        <circle cx="50" cy="50" r="46.5" fill="none" stroke="#fde047" stroke-width="1.8" stroke-dasharray="14 6" class="d6-spin-mid"/>
        <polygon class="deco-float" points="31,15 37,2 45,10 50,0 55,10 63,2 69,15" fill="#dc2626" stroke="#fde047" stroke-width="1.4"/>
      </svg>`
  },
  {
    id: "celestial", name: "👑 มงกุฎ VIP", rarityLabel: "VIP LEGEND", reqText: "ผู้สนับสนุน VIP",
    svg: `
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="41.5" fill="none" stroke="#f59e0b" stroke-width="4"/>
        <circle cx="50" cy="50" r="46" fill="none" stroke="#fef08a" stroke-width="1.6" stroke-dasharray="5 7" class="d6-spin-slow"/>
        <polygon class="deco-float" points="30,17 37,3 45,12 50,1 55,12 63,3 70,17" fill="#fde047" stroke="#92400e" stroke-width="1.5"/>
      </svg>`
  },
  {
    id: "s1_heart_legend", name: "💖 จักรพรรดิ SS1", rarityLabel: "LEGACY SS1", reqText: "Top 3 หัวใจ SS1",
    svg: `
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="41.8" fill="none" stroke="#fb7185" stroke-width="4.6"/>
        <circle cx="50" cy="50" r="46.8" fill="none" stroke="#fde047" stroke-width="2" stroke-dasharray="14 6" class="d6-spin-mid"/>
        <polygon class="deco-float" points="29,16 36,3 44,11 50,1 56,11 64,3 71,16" fill="#fb7185" stroke="#fef08a" stroke-width="1.5"/>
      </svg>`
  },
  {
    id: "admin_cosmic", name: "🌌👑 จักรพรรดิ BGT", rarityLabel: "ADMIN ONLY", reqText: "เฉพาะแอดมิน",
    svg: `
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="42" fill="none" stroke="#a855f7" stroke-width="4.6"/>
        <circle cx="50" cy="50" r="46.8" fill="none" stroke="#fde047" stroke-width="2" stroke-dasharray="16 8" class="d6-spin-mid"/>
        <polygon class="deco-float" points="28,16 36,2 44,11 50,-1 56,11 64,2 72,16" fill="#38bdf8" stroke="#fef08a" stroke-width="1.6"/>
      </svg>`
  }
];

const PROTO_SCRIPTS = {
  index: [
    "ยินดีต้อนรับสู่ BGT ครับ! ดูคลังเกมฟรีและแท่น Top 3 ด้านล่างได้เลย~ 🤖💙",
    "กดเช็กอินรับ 💠 ฟรี + กรอบหูจิ้งจอกทุกวันด้วยนะครับ!"
  ],
  games: [
    "รวมเกมแปลไทยฟรีบน itch.io, สถานะงานแปล และกระดานขอเกมครับ! 🎮✨",
    "อยากให้แปลเกมไหน กด '+ ขอเกมใหม่' แล้วใช้ 💠 ดันอันดับได้เลย!"
  ],
  events: [
    "มาส่งหัวใจ ชาร์จพลังบอลเก็งกิ ผลิตของขวัญ และหมุนตู้กาชาปองลุ้น 100,000 💠! 🔮"
  ],
  rank: [
    "ยินดีต้อนรับสู่ทำเนียบอันดับ Real-time! ลองแตะชื่อเพื่อนๆ เพื่อส่องโปรไฟล์สิครับ 🏆✨"
  ],
  eval: [
    "เล่นเกมจบแล้วมาให้คะแนนและแจ้งคำผิดได้ที่นี่เลยครับ 📝",
    "กระซิบ... อย่ากด 1 ดาวทุกข้อโดยไม่บอกเหตุผลล่ะ เดี๋ยวมีเรื่องหลอนๆ เกิดขึ้นนะ 👀"
  ],
  support: [
    "ทุกเกมฟรี 100% หากอยากสนับสนุน แนบสลิปหน้าเว็บได้เลย ไม่ต้องใช้ Discord ☕"
  ]
};

// =========================================================================
// 🔧 ตัวแปรระบบและฟังก์ชันพื้นฐาน
// =========================================================================

let db = null;
let currentUser = null;
let usersCache = {};
let itchCache = null;
let projectsCache = {};
let audioCtx = null;

let darkMode = localStorage.getItem("bgt_dark_mode") !== "0";
let fxOn = localStorage.getItem("bgt_genki_fx") !== "0";
let soundOn = localStorage.getItem("bgt_sound_on") !== "0";
let musicVolume = parseFloat(localStorage.getItem("bgt_bgm_vol") || "0.45");
let userPausedMusic = localStorage.getItem("bgt_bgm_paused") === "1";
let isHorrorTriggered = false;

const isLoyKrathongActive = () => Date.now() <= LOY_KRATHONG_END_MS;
const isChristmasEventNow = () => {
  const n = Date.now();
  return n >= XMAS_START_MS && n <= XMAS_END_MS;
};

const fmt = n => (Number(n) || 0).toLocaleString();
const fmtShort = n => {
  const v = Number(n) || 0;
  if (v >= 1e6) return (v / 1e6).toFixed(1) + "M";
  if (v >= 1e3) return (v / 1e3).toFixed(1) + "K";
  return fmt(v);
};

const esc = s => {
  const d = document.createElement("div");
  d.textContent = String(s || "");
  return d.innerHTML;
};

const todayTH = (off = 0) => {
  const d = new Date(Date.now() + 7 * 3600000 + off * 86400000);
  return d.toISOString().slice(0, 10);
};

const getPage = () => {
  const p = location.pathname.split("/").pop() || "index.html";
  return p.replace(".html", "") || "index";
};

function toast(msg) {
  const el = document.getElementById("toastMsg");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("show"), 3200);
}

function getProviderMeta(id, provider) {
  const p = provider || (String(id).startsWith("fb_") ? "facebook" : String(id).startsWith("g_") ? "google" : "discord");
  if (p === "facebook") return { key: "facebook", label: "📘 Facebook" };
  if (p === "google") return { key: "google", label: "📧 Gmail" };
  return { key: "discord", label: "💬 Discord" };
}

function sanitizeTrustedGameUrl(raw) {
  const t = String(raw || "").trim();
  if (!t) return { ok: true, url: "", hostLabel: "" };
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : "https://" + t);
    const h = u.hostname.toLowerCase();
    const allow = h === "itch.io" || h.endsWith(".itch.io") || h === "store.steampowered.com" || h === "vndb.org" || h.endsWith("booth.pm") || h.endsWith("dlsite.com");
    if (!allow || u.username || u.password) return { ok: false, url: "", hostLabel: "" };
    u.protocol = "https:";
    const label = h.includes("itch") ? "itch.io" : h.includes("steam") ? "Steam" : "Link";
    return { ok: true, url: u.href, hostLabel: label };
  } catch (e) {
    return { ok: false, url: "", hostLabel: "" };
  }
}

function applyBannerStyle(el, val) {
  if (!el) return;
  if (!val) {
    el.style.backgroundImage = "";
    el.style.background = "linear-gradient(135deg, #1e1b4b, #4338ca, #be123c)";
  } else if (val.startsWith("linear-gradient")) {
    el.style.backgroundImage = "";
    el.style.background = val;
  } else {
    el.style.background = "#0f172a";
    el.style.backgroundImage = `url("${val.replace(/"/g, "%22")}")`;
    el.style.backgroundSize = "cover";
    el.style.backgroundPosition = "center";
  }
}

// =========================================================================
// 🎖️ ระบบเลเวล, ยศ, ฉายา และกรอบรูป
// =========================================================================

function getHeartsForLevel(lv) {
  if (lv <= 1) return 0;
  const n = lv - 1;
  return Math.floor(8 * n + 0.45 * Math.pow(n, 2.35) + 0.000004 * Math.pow(n, 4.3));
}

function getLv(hearts) {
  const h = Math.max(0, Number(hearts) || 0);
  if (h < 8) return 1;
  let lv = Math.floor(Math.pow(h / 12, 0.42)) + 1;
  while (getHeartsForLevel(lv + 1) <= h) lv++;
  while (lv > 1 && getHeartsForLevel(lv) > h) lv--;
  return lv;
}

function getRarityByLevel(lv) {
  if (lv >= 1000) return { cls: "rarity-god", name: "GOD" };
  if (lv >= 500)  return { cls: "rarity-cosmic", name: "COSMIC" };
  if (lv >= 300)  return { cls: "rarity-mythic", name: "MYTHIC" };
  if (lv >= 200)  return { cls: "rarity-legendary", name: "LEGENDARY" };
  if (lv >= 160)  return { cls: "rarity-crimson", name: "CRIMSON" };
  if (lv >= 130)  return { cls: "rarity-magenta", name: "MAGENTA" };
  if (lv >= 100)  return { cls: "rarity-epic", name: "EPIC" };
  if (lv >= 75)   return { cls: "rarity-indigo", name: "INDIGO" };
  if (lv >= 50)   return { cls: "rarity-rare", name: "RARE" };
  if (lv >= 25)   return { cls: "rarity-teal", name: "TEAL" };
  if (lv >= 10)   return { cls: "rarity-uncommon", name: "UNCOMMON" };
  return { cls: "rarity-common", name: "COMMON" };
}

function getLevelData(hearts) {
  const lv = getLv(hearts);
  let tObj = LEVEL_TITLES[0];
  for (let i = LEVEL_TITLES.length - 1; i >= 0; i--) {
    if (lv >= LEVEL_TITLES[i].minLv) {
      tObj = LEVEL_TITLES[i];
      break;
    }
  }
  const r = getRarityByLevel(lv);
  return {
    level: lv,
    title: tObj.title,
    badge: `Lv.${fmt(lv)} ${tObj.title}`,
    rarityClass: r.cls,
    rarityName: r.name
  };
}

function getTier(baseTier, donateAmt) {
  const b = Number(baseTier) || 0;
  if (b === 99) return 99;
  const d = Number(donateAmt) || 0;
  const dt = d >= 1000 ? 4 : d >= 500 ? 3 : d >= 300 ? 2 : d > 0 ? 1 : 0;
  return dt > 0 ? Math.max(b, dt) : b;
}

const roleMeta = t => ROLE_TIERS.find(r => r.tier === Number(t)) || ROLE_TIERS[ROLE_TIERS.length - 1];

function getHorrorTierOfUser(u, uid) {
  if (u?.unlockedCurseKing || Number(u?.horrorTier) >= 5) return 5;
  if (currentUser && uid === currentUser.id && localStorage.getItem("bgt_curse_king_unlocked") === "1") return 5;
  let t = Number(u?.horrorTier) || (u?.unlockedHorrorRole ? 1 : 0);
  if (currentUser && uid === currentUser.id) {
    const localT = Number(localStorage.getItem("bgt_horror_tier") || 0);
    const localOld = localStorage.getItem("bgt_secret_horror_unlocked") === "1" ? 1 : 0;
    t = Math.max(t, localT, localOld);
  }
  return Math.min(5, Math.max(0, t));
}

const getHorrorRoleMeta = t => HORROR_ROLE_TIERS.find(x => x.tier === Number(t)) || null;
const getS1HeartLegendMeta = r => (r === 1 ? { name: "💖👑 ราชันหัวใจ #1 (SS1)" } : r === 2 ? { name: "💖🥈 เทพหัวใจ #2 (SS1)" } : r === 3 ? { name: "💖🥉 อัศวินหัวใจ #3 (SS1)" } : null);
const getWorkshopRankMeta = n => (n >= 500 ? { cls: "ws-5", name: "🎅👑 จักรพรรดิซานต้า" } : n >= 250 ? { cls: "ws-4", name: "🏭✨ เจ้าสัวโรงงาน" } : n >= 100 ? { cls: "ws-3", name: "🎁💜 ปรมาจารย์ห่อของขวัญ" } : n >= 30 ? { cls: "ws-2", name: "🧝‍♂️ เอลฟ์ช่างฝีมือ" } : n >= 1 ? { cls: "ws-1", name: "🎄 เอลฟ์ฝึกหัด" } : null);

function isDecorationUnlocked(id, u, uid) {
  if (!id || id === "none") return true;
  const days = Number(u?.totalCheckins) || 0;
  const lv = getLv(u?.heartsClicked || 0);
  const ht = getHorrorTierOfUser(u, uid);
  const vip = !!(Number(u?.donateAmount) > 0 || u?.devSupporter || Number(u?.roleTier) > 0);

  if (id === "fox_ears") return days >= 1;
  if (id === "sakura") return days >= 3;
  if (id === "xmas") return days >= 5;
  if (id === "cyber") return days >= 7;
  if (id === "fire") return lv >= 20;
  if (id === "cursed") return ht >= 1;
  if (id === "curse_king") return ht >= 5;
  if (id === "celestial") return vip;
  if (id === "s1_heart_legend") return (Number(u?.s1HeartTopRank) || 0) >= 1;
  if (id === "admin_cosmic") return !!(Number(u?.roleTier) === 99 || (currentUser && uid === currentUser.id && currentUser.isVoteAdmin));
  return false;
}

function applyAvatarDecoration(el, decoId) {
  if (!el) return;
  const id = decoId || "none";
  if (el.dataset.decoId === id) return;
  el.dataset.decoId = id;
  const f = AVATAR_DECORATIONS.find(d => d.id === id);
  el.innerHTML = f ? f.svg : "";
}

function getUnlockedTitlesForUser(uid, u) {
  const lvInfo = getLevelData(u?.heartsClicked || 0);
  const list = [{ id: "level", label: lvInfo.title }];

  const hm = getHorrorRoleMeta(getHorrorTierOfUser(u, uid));
  if (hm) list.push({ id: "horror", label: hm.name });
  if (u?.devSupporter) list.push({ id: "patron", label: "🕊️💎 『 ผู้พิทักษ์ผู้สร้าง 』" });

  const s1 = getS1HeartLegendMeta(Number(u?.s1HeartTopRank));
  if (s1) list.push({ id: "s1_heart", label: s1.name });

  const ws = getWorkshopRankMeta(Number(u?.xmasGiftCountV2));
  if (ws) list.push({ id: "xmas_ws", label: ws.name });

  return list;
}

function cycleEquippedTitle() {
  if (!currentUser || !db) return;
  playClickSound();
  const u = usersCache[currentUser.id] || {};
  const titles = getUnlockedTitlesForUser(currentUser.id, u);
  if (titles.length <= 1) return toast("✨ ตอนนี้คุณมี 1 ฉายา — ร่วมกิจกรรมเพื่อปลดล็อกเพิ่มนะ!");
  const curIdx = titles.findIndex(t => t.id === (u.equippedTitleId || "level"));
  const next = titles[(curIdx + 1) % titles.length];
  db.ref(`users/${currentUser.id}/equippedTitleId`).set(next.id);
  toast(`🏷️ เปลี่ยนฉายาเป็น: ${next.label}`);
}

// =========================================================================
// 🔊 ระบบเสียง UI, เพลง BGM & ภาษา
// =========================================================================

function initAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();
}

function playTone(type, f1, f2, dur, vol) {
  if (!soundOn) return;
  try {
    initAudio();
    if (audioCtx.state !== "running") return;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, audioCtx.currentTime);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, audioCtx.currentTime + dur);
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + dur + 0.01);
  } catch (e) {}
}

const playHoverSound = () => !isHorrorTriggered && playTone("sine", 680, 980, 0.04, 0.035);
const playClickSound = () => playTone(isHorrorTriggered ? "sine" : "triangle", isHorrorTriggered ? 140 : 784, isHorrorTriggered ? 80 : 1175, 0.08, 0.08);
const blip = f => playTone("triangle", f || 820, null, 0.07, 0.06);
const playCoinSound = () => { blip(987); setTimeout(() => blip(1318), 70); };
const playSuccessSound = () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f), i * 70));
const playMilestoneFanfare = () => [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => blip(f), i * 70));

function startChristmasMusic() {
  if (isHorrorTriggered || getPage() === "login" || userPausedMusic || musicVolume <= 0) return;
  const au = document.getElementById("bgmAudio");
  if (!au) return;
  au.volume = musicVolume;
  au.loop = true;
  au.play().then(() => {
    const ic = document.getElementById("musicStateIcon");
    if (ic) ic.textContent = "⏸️";
  }).catch(() => {});
}

function stopChristmasMusic() {
  const au = document.getElementById("bgmAudio");
  if (au) au.pause();
  const ic = document.getElementById("musicStateIcon");
  if (ic && !isHorrorTriggered) ic.textContent = "▶️";
}

function toggleChristmasMusic() {
  if (isHorrorTriggered) return;
  const au = document.getElementById("bgmAudio");
  if (au && !au.paused) {
    userPausedMusic = true;
    localStorage.setItem("bgt_bgm_paused", "1");
    stopChristmasMusic();
  } else {
    userPausedMusic = false;
    localStorage.setItem("bgt_bgm_paused", "0");
    startChristmasMusic();
  }
}

function changeMusicVolume(val) {
  musicVolume = Math.max(0, Math.min(1, Number(val) / 100));
  localStorage.setItem("bgt_bgm_vol", String(musicVolume));
  const pct = document.getElementById("volumePercentText");
  if (pct) pct.textContent = val + "%";
  const au = document.getElementById("bgmAudio");
  if (au) au.volume = musicVolume;
  if (!userPausedMusic && musicVolume > 0 && au?.paused) startChristmasMusic();
}

function toggleSound() {
  soundOn = !soundOn;
  localStorage.setItem("bgt_sound_on", soundOn ? "1" : "0");
  document.getElementById("soundIcon").textContent = soundOn ? "🔔" : "🔕";
  document.getElementById("soundLabel").textContent = soundOn ? "เสียงปุ่ม: เปิด" : "เสียงปุ่ม: ปิด";
  if (soundOn) playClickSound();
}

function toggleGenkiFx() {
  playClickSound();
  fxOn = !fxOn;
  localStorage.setItem("bgt_genki_fx", fxOn ? "1" : "0");
  document.body.classList.toggle("bgt-no-fx", !fxOn);
  const el = document.getElementById("genkiFxLabel");
  if (el) el.textContent = fxOn ? "เอฟเฟกต์: เปิด" : "เอฟเฟกต์: ปิด";
}

function toggleTheme() {
  playClickSound();
  darkMode = !darkMode;
  localStorage.setItem("bgt_dark_mode", darkMode ? "1" : "0");
  document.body.classList.toggle("bgt-dark-mode", darkMode);
  const b = document.getElementById("themeBtnIcon");
  if (b) b.textContent = darkMode ? "🌙" : "☀️";
}

document.addEventListener("pointerdown", () => {
  try { initAudio(); } catch (e) {}
  startChristmasMusic();
}, { once: true, passive: true });

document.addEventListener("visibilitychange", () => {
  const au = document.getElementById("bgmAudio");
  if (document.hidden) {
    au?.pause();
    audioCtx?.suspend().catch(() => {});
  } else {
    audioCtx?.resume().catch(() => {});
    if (!userPausedMusic && !isHorrorTriggered) startChristmasMusic();
  }
});

function toggleSiteLanguage() {
  playClickSound();
  const toEn = localStorage.getItem("bgt_site_lang_v1") !== "en";
  localStorage.setItem("bgt_site_lang_v1", toEn ? "en" : "th");
  document.cookie = toEn
    ? "googtrans=/th/en; path=/;"
    : "googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
  location.reload();
}

window.googleTranslateElementInit = () => {
  if (typeof google !== "undefined" && google.translate) {
    new google.translate.TranslateElement(
      { pageLanguage: "th", includedLanguages: "en,th", autoDisplay: false },
      "google_translate_element"
    );
  }
};

// =========================================================================
// ⚡ Genkidama, Soft-Cap Farm & Achievements
// =========================================================================

let genkiCharge = 0;
let genkiLast = 0;
let genkiRunning = false;
let genkiParts = [];
let _farmBuf = 0;
let _pendingFarmPts = 0;
let _farmTimer = null;
const _clickGuards = {};

function getGenkiStageData(norm) {
  if (norm >= 0.95) return { mult: 2.0, r: 168, g: 85,  b: 247, label: "MAX x2.0" };
  if (norm >= 0.78) return { mult: 1.8, r: 239, g: 68,  b: 68,  label: "x1.8" };
  if (norm >= 0.58) return { mult: 1.6, r: 245, g: 158, b: 11,  label: "x1.6" };
  if (norm >= 0.38) return { mult: 1.4, r: 16,  g: 185, b: 129, label: "x1.4" };
  if (norm >= 0.18) return { mult: 1.2, r: 37,  g: 99,  b: 235, label: "x1.2" };
  return { mult: 1.0, r: 56, g: 189, b: 248, label: "x1.0" };
}

function feedGenkidama(cx, cy) {
  if (isHorrorTriggered) return;
  genkiLast = Date.now();
  genkiCharge = Math.min(300, genkiCharge + 3.2);
  triggerProtoComboCheer();
  if (!fxOn) return;
  const pal = getGenkiStageData(genkiCharge / 300);
  const c = document.getElementById("genkidamaCanvas");
  if (!c) return;
  for (let i = 0; i < 3; i++) {
    genkiParts.push({
      x: cx || Math.random() * c.width,
      y: cy || Math.random() * c.height,
      r: Math.random() * 3 + 1.5,
      c: pal
    });
  }
  if (!genkiRunning) {
    genkiRunning = true;
    requestAnimationFrame(animGenki);
  }
}

function animGenki() {
  const c = document.getElementById("genkidamaCanvas");
  if (!c) {
    genkiRunning = false;
    return;
  }
  c.width = innerWidth;
  c.height = innerHeight;
  const ctx = c.getContext("2d");
  const tx = c.width * 0.5;
  const ty = c.height * 0.25;

  if (Date.now() - genkiLast > 350) genkiCharge = Math.max(0, genkiCharge - 3);
  ctx.clearRect(0, 0, c.width, c.height);

  for (let i = genkiParts.length - 1; i >= 0; i--) {
    const p = genkiParts[i];
    const dx = tx - p.x;
    const dy = ty - p.y;
    if (Math.hypot(dx, dy) < 16) {
      genkiParts.splice(i, 1);
      continue;
    }
    p.x += dx * 0.12;
    p.y += dy * 0.12;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, 6.28);
    ctx.fillStyle = `rgb(${p.c.r},${p.c.g},${p.c.b})`;
    ctx.fill();
  }

  if (genkiCharge > 5) {
    const norm = genkiCharge / 300;
    const pal = getGenkiStageData(norm);
    const rad = 16 + norm * 85;
    const gr = ctx.createRadialGradient(tx, ty, 2, tx, ty, rad * 1.4);
    gr.addColorStop(0, "#fff");
    gr.addColorStop(0.5, `rgba(${pal.r},${pal.g},${pal.b},0.75)`);
    gr.addColorStop(1, "rgba(0,0,0,0)");
    ctx.beginPath();
    ctx.arc(tx, ty, rad * 1.4, 0, 6.28);
    ctx.fillStyle = gr;
    ctx.fill();
    ctx.font = "800 16px Kanit, sans-serif";
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.fillText("⚡ " + pal.label, tx, ty);
  }

  if (genkiCharge > 0 || genkiParts.length > 0) requestAnimationFrame(animGenki);
  else genkiRunning = false;
}

function checkStealthAntiAutoClick(key) {
  const now = Date.now();
  if (!_clickGuards[key]) _clickGuards[key] = { stamps: [], last: 0 };
  const g = _clickGuards[key];
  g.stamps.push(now);
  while (g.stamps.length && now - g.stamps[0] > 1000) g.stamps.shift();
  const gap = g.stamps.length > 20 ? 150 : 50;
  if (now - g.last >= gap) {
    g.last = now;
    return true;
  }
  return false;
}

function getUserEcoData(uid) {
  const u = (uid && usersCache[uid]) ? usersCache[uid] : {};
  const sameDay = u.ecoDate === todayTH(0);
  const extra = (currentUser && uid === currentUser.id) ? _pendingFarmPts : 0;
  return {
    points: Math.max(0, (Number(u.pawPoints) || 0) + extra),
    farmedToday: (sameDay ? (Number(u.ecoFarmToday) || 0) : 0) + extra,
    votesToday: sameDay ? (Number(u.ecoVotesToday) || 0) : 0,
    achUnlocked: u.achievements?.unlocked || {},
    achClaimed: u.achievements?.claimed || {},
    achPinned: Array.isArray(u.achievements?.pinned) ? u.achievements.pinned : []
  };
}

function getFarmStepInfo(f) {
  if (f < 500)  return { rate: 1.00, rateText: "100%" };
  if (f < 1000) return { rate: 0.50, rateText: "50%" };
  if (f < 1500) return { rate: 0.25, rateText: "25%" };
  if (f < 2000) return { rate: 0.10, rateText: "10%" };
  return { rate: 0.02, rateText: "2%" };
}

function getNextVoteCost(v) {
  if (v < 5)  return { cost: 50,  tierLabel: "ปกติ" };
  if (v < 10) return { cost: 100, tierLabel: "x2" };
  if (v < 15) return { cost: 250, tierLabel: "x5" };
  return { cost: 500, tierLabel: "x10" };
}

function addSoftCapFarmClick(uid) {
  if (!uid || !db) return;
  const eco = getUserEcoData(uid);
  const step = getFarmStepInfo(eco.farmedToday);
  const mult = getGenkiStageData(Math.min(1, genkiCharge / 300)).mult;
  _farmBuf += step.rate * mult;
  const gain = Math.floor(_farmBuf);
  if (gain > 0) {
    _farmBuf -= gain;
    _pendingFarmPts += gain;
    clearTimeout(_farmTimer);
    _farmTimer = setTimeout(flushPendingFarmPoints, 1000);
    if (eco.farmedToday + gain >= DAILY_FARM_CAP) unlockAchievement("softcap_farmer");
    updateNavEcoUI();
    window.onAuthUpdated?.(currentUser);
  }
}

function flushPendingFarmPoints() {
  if (!db || !currentUser || _pendingFarmPts <= 0) return;
  const uid = currentUser.id;
  const batch = _pendingFarmPts;
  const today = todayTH(0);
  _pendingFarmPts = 0;

  const isNewDay = usersCache[uid]?.ecoDate !== today;
  const up = {
    [`users/${uid}/pawPoints`]: firebase.database.ServerValue.increment(batch),
    [`users/${uid}/ecoDate`]: today,
    [`users/${uid}/ecoFarmToday`]: isNewDay ? batch : firebase.database.ServerValue.increment(batch)
  };
  if (isNewDay) up[`users/${uid}/ecoVotesToday`] = 0;

  db.ref().update(up).catch(() => {
    _pendingFarmPts += batch;
  });
}

window.addEventListener("beforeunload", flushPendingFarmPoints);

const _localAch = new Set();
function unlockAchievement(id) {
  if (!db || !currentUser) return;
  const eco = getUserEcoData(currentUser.id);
  if (eco.achUnlocked[id] || _localAch.has(id)) return;
  const m = BGT_ACHIEVEMENTS.find(a => a.id === id);
  if (!m) return;

  _localAch.add(id);
  db.ref(`users/${currentUser.id}/achievements/unlocked/${id}`).set(Date.now());
  playMilestoneFanfare();

  const pop = document.getElementById("bgtAchUnlockPopup");
  if (pop) {
    document.getElementById("achPopIcon").textContent = m.icon;
    document.getElementById("achPopTitle").textContent = m.title;
    document.getElementById("achPopReward").textContent = `🎁 รับ +${m.reward} 💠 ในหน้าอชีฟเม้น!`;
    pop.classList.add("show");
    setTimeout(() => pop.classList.remove("show"), 4000);
  }
}

function checkAutoAchievements() {
  if (!currentUser || !usersCache[currentUser.id]) return;
  const u = usersCache[currentUser.id];
  const days = Number(u.totalCheckins) || 0;
  const lv = getLv(u.heartsClicked || 0);

  if (days >= 1) unlockAchievement("first_checkin");
  if (days >= 7) unlockAchievement("streak_7");
  if (lv >= 20) unlockAchievement("lv_20");
  if (lv >= 50) unlockAchievement("lv_50");
  if (lv >= 100) unlockAchievement("lv_100");
  if ((Number(u.xmasGiftCountV2) || 0) > 0) unlockAchievement("event_xmas");
  if ((Number(u.donateAmount) || 0) > 0 || u.devSupporter) unlockAchievement("vip_patron");
  if (getHorrorTierOfUser(u, currentUser.id) >= 1) unlockAchievement("secret_curse_1");
  if (getHorrorTierOfUser(u, currentUser.id) >= 5) unlockAchievement("secret_curse_king");
}

function openAchievementModal() {
  if (!currentUser) return (location.href = "login.html");
  checkAutoAchievements();
  const eco = getUserEcoData(currentUser.id);
  const grid = document.getElementById("bgtAchListGrid");
  const cnt = BGT_ACHIEVEMENTS.filter(a => eco.achUnlocked[a.id]).length;

  document.getElementById("achSummaryText").textContent = `ปลดล็อกแล้ว ${cnt} / ${BGT_ACHIEVEMENTS.length}`;
  document.getElementById("achPinnedText").textContent = `📌 ${eco.achPinned.length} / 3`;
  document.getElementById("achSummaryFill").style.width = `${Math.round((cnt / BGT_ACHIEVEMENTS.length) * 100)}%`;

  grid.innerHTML = BGT_ACHIEVEMENTS.map(a => {
    const unl = !!eco.achUnlocked[a.id];
    const clm = !!eco.achClaimed[a.id];
    const pin = eco.achPinned.includes(a.id);
    const hide = a.secret && !unl;

    let act = `<span style="color:#64748b; font-size:0.72rem;">🔒 +${a.reward} 💠</span>`;
    if (unl) {
      const claimBtn = clm
        ? `<span style="color:#4ade80; font-size:0.72rem;">✅ รับแล้ว</span>`
        : `<button class="btn btn-primary" style="padding:3px 9px; font-size:0.72rem;" onclick="claimAchReward('${a.id}')">รับ +${a.reward} 💠</button>`;
      const pinBtn = `<button class="btn btn-dark" style="padding:3px 9px; font-size:0.72rem; ${pin ? "background:#38bdf8; color:#000;" : ""}" onclick="togglePinAch('${a.id}')">${pin ? "📌 ปักอยู่" : "📌 อวด"}</button>`;
      act = claimBtn + pinBtn;
    }

    return `
      <div class="ach-card">
        <div class="ach-icon-box">${hide ? "❓" : a.icon}</div>
        <div>
          <div style="font-weight:700; font-size:0.88rem;">${hide ? "???" : esc(a.title)}</div>
          <div style="font-size:0.72rem; color:#94a3b8; margin-bottom:6px;">${hide ? "ซ่อนอยู่..." : esc(a.desc)}</div>
          <div style="display:flex; gap:5px; flex-wrap:wrap;">${act}</div>
        </div>
      </div>`;
  }).join("");

  document.getElementById("bgtAchModal").style.display = "flex";
}

function claimAchReward(id) {
  const eco = getUserEcoData(currentUser.id);
  const m = BGT_ACHIEVEMENTS.find(a => a.id === id);
  if (!m || !eco.achUnlocked[id] || eco.achClaimed[id]) return;
  playCoinSound();
  db.ref().update({
    [`users/${currentUser.id}/achievements/claimed/${id}`]: true,
    [`users/${currentUser.id}/pawPoints`]: firebase.database.ServerValue.increment(m.reward)
  }).then(() => {
    toast(`🎉 รับ +${m.reward} 💠 สำเร็จ!`);
    openAchievementModal();
  });
}

function togglePinAch(id) {
  const eco = getUserEcoData(currentUser.id);
  let next = [...eco.achPinned];
  if (next.includes(id)) next = next.filter(x => x !== id);
  else if (next.length >= 3) return toast("📌 ปักหมุดได้สูงสุด 3 อันครับ");
  else next.push(id);
  db.ref(`users/${currentUser.id}/achievements/pinned`).set(next).then(() => openAchievementModal());
}

function renderAchShowcaseInto(elId, uid) {
  const box = document.getElementById(elId);
  if (!box) return;
  const eco = getUserEcoData(uid);
  const pinned = eco.achPinned.filter(id => eco.achUnlocked[id]).slice(0, 3);
  if (!pinned.length) {
    box.innerHTML = "";
    return;
  }
  const tiles = pinned.map(id => {
    const m = BGT_ACHIEVEMENTS.find(a => a.id === id);
    if (!m) return "";
    return `
      <div class="bgt-trophy-tile">
        <div class="bgt-hex-medal">${m.icon}</div>
        <div class="bgt-trophy-meta">
          <span class="bgt-trophy-tier">${m.rarity.toUpperCase()}</span>
          <span class="bgt-trophy-name">${esc(m.title)}</span>
        </div>
      </div>`;
  }).join("");

  box.innerHTML = `
    <div class="bgt-ach-shelf-head"><span>🏆 TROPHY CASE</span><span>${pinned.length}/3</span></div>
    <div class="bgt-ach-shelf-grid">${tiles}</div>`;
}

// =========================================================================
// 🤖 PROTO-AI (GPU Smooth + FM Synth Robot Voice + Cheer Mode)
// =========================================================================

const PROTO_SPRITES = {
  idle:  "images/proto_idle.png",
  blink: "images/proto_blink.png",
  talk:  "images/proto_talk.png",
  blush: "images/proto_blush.png",
  cheer: "images/proto_cheer.png"
};
const _pReady = {};
Object.keys(PROTO_SPRITES).forEach(k => {
  const i = new Image();
  i.onload = () => (_pReady[k] = true);
  i.src = PROTO_SPRITES[k];
});

let _pIdx = 0;
let _pBusy = false;
let _pCheering = false;
let _pTypeT = null;
let _pTalkT = null;
let _pBlushT = null;
let _pCheerEndT = null;
let _pLastCheer = 0;

function playProtoRobotBlip() {
  if (!soundOn || isHorrorTriggered || !audioCtx || audioCtx.state !== "running") return;
  try {
    const now = audioCtx.currentTime;
    const o = audioCtx.createOscillator();
    const m = audioCtx.createOscillator();
    const mg = audioCtx.createGain();
    const f = audioCtx.createBiquadFilter();
    const g = audioCtx.createGain();

    const pitch = [440, 523.25, 587.33, 659.25, 740, 880][Math.floor(Math.random() * 6)];
    o.type = "square";
    o.frequency.setValueAtTime(pitch, now);
    o.frequency.setValueAtTime(pitch * (Math.random() < 0.5 ? 1.12 : 0.92), now + 0.025);

    m.type = "sine";
    m.frequency.setValueAtTime(58, now);
    mg.gain.setValueAtTime(32, now);

    f.type = "bandpass";
    f.frequency.setValueAtTime(1450, now);
    f.Q.setValueAtTime(2.6, now);

    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    m.connect(mg);
    mg.connect(o.frequency);
    o.connect(f);
    f.connect(g);
    g.connect(audioCtx.destination);

    o.start(now);
    m.start(now);
    o.stop(now + 0.06);
    m.stop(now + 0.06);
  } catch (e) {}
}

function setProtoSprite(m) {
  const img = document.getElementById("protoImg");
  if (!img) return;
  const use = _pReady[m] ? m : (_pReady.idle ? "idle" : null);
  if (use && img.dataset.m !== use) {
    img.dataset.m = use;
    img.src = PROTO_SPRITES[use];
  }
}

function setProtoMin(min) {
  playClickSound();
  sessionStorage.setItem("bgt_proto_min", min ? "1" : "0");
  document.getElementById("protoBox")?.classList.toggle("min", !!min);
  if (!min) nextProtoLine();
}

function speakProto(text) {
  const box = document.getElementById("protoBox");
  const txt = document.getElementById("protoTxt");
  if (!box || !txt || box.classList.contains("min") || isHorrorTriggered) return;

  clearInterval(_pTypeT);
  clearInterval(_pTalkT);
  clearTimeout(_pBlushT);
  _pBusy = true;
  _pCheering = false;
  box.classList.remove("blushing", "cheering");
  box.classList.add("talking");
  txt.textContent = "";

  let open = true;
  setProtoSprite("talk");
  _pTalkT = setInterval(() => {
    open = !open;
    setProtoSprite(open ? "talk" : "blink");
  }, 125);

  const chars = Array.from(text);
  let i = 0;
  _pTypeT = setInterval(() => {
    if (i < chars.length) {
      const ch = chars[i++];
      txt.textContent += ch;
      if (ch.trim() && i % 2 === 1) playProtoRobotBlip();
    } else {
      clearInterval(_pTypeT);
      clearInterval(_pTalkT);
      _pBusy = false;
      box.classList.remove("talking");
      setProtoSprite("idle");
    }
  }, 38);
}

function nextProtoLine() {
  const l = PROTO_SCRIPTS[getPage()] || PROTO_SCRIPTS.index;
  speakProto(l[_pIdx++ % l.length]);
}

function pokeProto() {
  playProtoRobotBlip();
  const box = document.getElementById("protoBox");
  const txt = document.getElementById("protoTxt");
  if (!box || !txt) return;

  clearInterval(_pTypeT);
  clearInterval(_pTalkT);
  clearTimeout(_pBlushT);
  clearTimeout(_pCheerEndT);

  _pBusy = true;
  _pCheering = false;
  box.classList.remove("talking", "cheering", "blushing");
  void box.offsetWidth;
  box.classList.add("blushing");
  setProtoSprite("blush");
  txt.textContent = "บี๊บ—! จิ้มทำไมครับ เขินนะ เซ็นเซอร์ร้อนหมดแล้ว >///< 💙";

  _pBlushT = setTimeout(() => {
    _pBusy = false;
    box.classList.remove("blushing");
    setProtoSprite("idle");
  }, 2400);
}

function triggerProtoComboCheer() {
  const box = document.getElementById("protoBox");
  const txt = document.getElementById("protoTxt");
  if (!box || !txt || box.classList.contains("min") || isHorrorTriggered || genkiCharge < 12) return;

  const now = Date.now();
  if (!_pCheering) {
    clearInterval(_pTypeT);
    clearInterval(_pTalkT);
    clearTimeout(_pBlushT);
    _pBusy = true;
    _pCheering = true;
    _pLastCheer = 0;
    box.classList.remove("talking", "blushing");
    box.classList.add("cheering");
    setProtoSprite("cheer");
  }

  if (now - _pLastCheer >= 2200) {
    _pLastCheer = now;
    const cheerLines = [
      "กดเลย! พลังพุ่งปรี๊ดเลยครับ! ⚡🔥",
      "แว่น LED สว่างจ้าแล้ว! 😎✨",
      "นิ้วเทพมาก สู้เขาครับ! 🦾💥"
    ];
    txt.textContent = cheerLines[Math.floor(Math.random() * cheerLines.length)];
    playProtoRobotBlip();
  }

  clearTimeout(_pCheerEndT);
  _pCheerEndT = setTimeout(() => {
    _pCheering = false;
    _pBusy = false;
    box.classList.remove("cheering");
    setProtoSprite("idle");
    txt.textContent = "สุดยอดไปเลยครับ! 💙✨";
  }, 1500);
}

function initProtoLoop() {
  if (getPage() === "login") {
    const b = document.getElementById("protoBox");
    if (b) b.style.display = "none";
    return;
  }
  setTimeout(nextProtoLine, 450);
  setInterval(() => {
    if (!_pBusy && !isHorrorTriggered && !document.getElementById("protoBox")?.classList.contains("min")) {
      nextProtoLine();
    }
  }, 10000);
  setInterval(() => {
    if (!_pBusy && !isHorrorTriggered && !document.getElementById("protoBox")?.classList.contains("min")) {
      setProtoSprite("blink");
      setTimeout(() => {
        if (!_pBusy) setProtoSprite("idle");
      }, 170);
    }
  }, 3600);
}

// =========================================================================
// 🧱 Shell Builder (Navbar, Controls, Modals, Hover Card & Footer)
// =========================================================================

function buildShell() {
  document.body.classList.toggle("bgt-dark-mode", darkMode);
  document.body.classList.toggle("bgt-no-fx", !fxOn);
  if (isLoyKrathongActive()) document.body.classList.add("loy-krathong-mode");
  else if (isChristmasEventNow()) document.body.classList.add("xmas-mode");

  const page = getPage();
  const links = [
    ["index",   "index.html",   "🏠 หน้าหลัก"],
    ["games",   "games.html",   "🎮 เกม & ขอเกม"],
    ["events",  "events.html",  "🎉 กิจกรรม & กาชา"],
    ["rank",    "rank.html",    "🏆 อันดับ"],
    ["eval",    "eval.html",    "📝 ประเมินเกม"],
    ["support", "support.html", "🎁 สนับสนุน & ผู้พัฒนา"]
  ];

  const bg = document.createElement("div");
  bg.className = "bg-effects";
  bg.innerHTML = `<div class="orb orb-1"></div><div class="orb orb-2"></div><div class="orb orb-3"></div>`;
  document.body.prepend(bg);

  const sc = document.createElement("canvas");
  sc.id = "snowCanvas";
  document.body.prepend(sc);

  const gc = document.createElement("canvas");
  gc.id = "genkidamaCanvas";
  document.body.prepend(gc);

  const au = document.createElement("audio");
  au.id = "bgmAudio";
  au.src = "images/bgm1.mp3";
  au.preload = "auto";
  document.body.prepend(au);

  const nav = document.createElement("nav");
  nav.className = "top-navbar";
  nav.innerHTML = `
    <div class="nav-left">
      <a href="index.html"><img src="images/logo.png" class="nav-logo" onerror="this.src='logo.png'"></a>
      <div class="nav-links">
        ${links.map(([k, h, t]) => `<a href="${h}" class="nav-tab ${page === k ? "active" : ""}">${t}</a>`).join("")}
      </div>
    </div>
    <div class="nav-right">
      <div class="nav-search-wrap">
        <span class="nav-search-icon">🔍</span>
        <input type="text" id="globalGameSearch" class="nav-search-input" placeholder="ค้นหาเกม..." oninput="window.onGlobalSearch?.(this.value)">
      </div>
      <button type="button" class="nav-btn nav-mini" id="themeBtnIcon" onclick="toggleTheme()">${darkMode ? "🌙" : "☀️"}</button>
      <a href="login.html" class="nav-btn" id="navLoginBtn">🔐 ล็อกอิน</a>
      <div id="navUserBox" style="display:none; align-items:center; gap:7px;">
        <button type="button" class="nav-pts-chip" id="navPts" onclick="openAchievementModal()">💠 0</button>
        <button type="button" class="nav-profile-pill" id="navProfilePill" onclick="toggleMenu(event)">
          <span class="nav-avatar-frame" id="navAvatarFrame">
            <img id="navAv" src="" referrerpolicy="no-referrer">
            <span class="avatar-deco-overlay" id="navAvatarDeco"></span>
          </span>
          <span class="nav-profile-meta">
            <span class="nav-profile-name" id="navNm">-</span>
            <span class="nav-profile-role" id="navRole">-</span>
          </span>
          <span style="font-size:0.7rem; color:#94a3b8;">▾</span>
        </button>
        <div class="nav-dropdown" id="navDrop">
          <div class="nd-header">
            <div style="font-weight:700; color:#fff;" id="ndUserName">-</div>
            <div style="font-size:0.74rem; color:#38bdf8;" id="ndUserRole">-</div>
          </div>
          <button type="button" class="nd-item" onclick="claimCheckin()"><span>📅 เช็กอินรายวัน</span><span class="nd-pill-tag" id="ndCheckinTag">+200 💠</span></button>
          <button type="button" class="nd-item" onclick="openEditProfile()"><span>✏️ แต่งโปรไฟล์ & กรอบ</span></button>
          <button type="button" class="nd-item" onclick="openAchievementModal()"><span>🏆 หอเกียรติยศอชีฟเม้น</span><span class="nd-pill-tag" id="ndAchTag">💠 0</span></button>
          <button type="button" class="nd-item" id="ndRefreshRoleBtn" onclick="refreshDiscordRole()"><span>🔄 รีเฟรชยศ Discord</span></button>
          <button type="button" class="nd-item" id="navTestCurseBtn" style="display:none; color:#fca5a5;" onclick="adminTestCurseKing()"><span>👁️ ทดสอบฉากราชาคำสาป</span><span class="nd-pill-tag">ADMIN</span></button>
          <div class="nd-divider"></div>
          <button type="button" class="nd-item" onclick="toggleTheme()"><span>🌗 สลับมืด/สว่าง</span></button>
          <button type="button" class="nd-item notranslate" onclick="toggleSiteLanguage()"><span>🌐 เปลี่ยนภาษา (TH/EN)</span></button>
          <button type="button" class="nd-item danger" onclick="bgtLogout()"><span>🚪 ออกจากระบบ</span></button>
        </div>
      </div>
    </div>`;
  document.body.prepend(nav);

  if (page !== "login") {
    const fc = document.createElement("div");
    fc.className = "floating-controls";
    fc.innerHTML = `
      <div class="music-player-pill">
        <button type="button" class="music-toggle-btn" onclick="toggleChristmasMusic()">
          <span id="musicStateIcon">▶️</span> <span id="musicStateText">เพลงคริสต์มาส 🎄</span>
        </button>
        <span>🔊</span>
        <input type="range" class="volume-slider" min="0" max="100" value="${Math.round(musicVolume * 100)}" oninput="changeMusicVolume(this.value)">
        <span id="volumePercentText" style="font-size:0.74rem; color:#fde68a;">${Math.round(musicVolume * 100)}%</span>
      </div>
      <button type="button" class="pill-control-btn" onclick="toggleSound()">
        <span id="soundIcon">${soundOn ? "🔔" : "🔕"}</span>
        <span id="soundLabel">${soundOn ? "เสียงปุ่ม: เปิด" : "เสียงปุ่ม: ปิด"}</span>
      </button>
      <button type="button" class="pill-control-btn" onclick="toggleGenkiFx()">
        <span>🌌</span>
        <span id="genkiFxLabel">${fxOn ? "เอฟเฟกต์: เปิด" : "เอฟเฟกต์: ปิด"}</span>
      </button>
      <button type="button" class="pill-control-btn notranslate" onclick="toggleSiteLanguage()">
        <span>🌐</span>
        <span>${localStorage.getItem("bgt_site_lang_v1") === "en" ? "TH" : "EN"}</span>
      </button>
      <div id="google_translate_element" style="display:none;"></div>`;
    document.body.prepend(fc);
  }

  const startMin = sessionStorage.getItem("bgt_proto_min") ?? (innerWidth <= 768 ? "1" : "0");
  const extra = document.createElement("div");
  extra.innerHTML = `
    <div class="toast-msg" id="toastMsg"></div>

    <div id="bgtAchUnlockPopup">
      <div id="achPopIcon" style="font-size:2rem;">🏆</div>
      <div>
        <div style="font-size:0.7rem; color:#fde047;">✨ ปลดล็อกอชีฟเม้นใหม่!</div>
        <div id="achPopTitle" style="font-weight:800;">-</div>
        <div id="achPopReward" style="font-size:0.75rem; color:#7dd3fc;"></div>
      </div>
    </div>

    <div class="modal-overlay" id="bgtAchModal" onclick="if(event.target===this)this.style.display='none';">
      <div class="ach-modal-box">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <h2 style="margin:0; color:#fde047;">🏆 หอเกียรติยศอชีฟเม้น</h2>
          <button class="btn btn-dark" onclick="document.getElementById('bgtAchModal').style.display='none';">✕</button>
        </div>
        <div style="margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; font-size:0.82rem;">
            <span id="achSummaryText">0</span>
            <span id="achPinnedText">0/3</span>
          </div>
          <div class="track"><div class="fill" id="achSummaryFill"></div></div>
        </div>
        <div class="ach-list-grid" id="bgtAchListGrid"></div>
      </div>
    </div>

    <div class="modal-overlay" id="editModal" onclick="if(event.target===this)this.style.display='none';">
      <div class="modal-box">
        <h3 style="margin:0 0 10px; color:#fde047;">✏️ ตกแต่งโปรไฟล์</h3>
        <div style="background:#0f111a; border-radius:14px; overflow:hidden; margin-bottom:12px;">
          <div id="epPreviewBanner" style="height:82px; background-size:cover; background-position:center;"></div>
          <div style="padding:0 12px 10px;">
            <div style="position:relative; width:62px; height:62px; margin-top:-31px;">
              <img id="epPreviewAv" src="" style="width:100%; height:100%; border-radius:50%; object-fit:cover; border:3px solid #0f111a;">
              <div class="avatar-deco-overlay" id="epPreviewDeco"></div>
            </div>
            <div id="epPreviewName" style="font-weight:700; margin-top:4px;">-</div>
            <div id="epPreviewBio" style="font-size:0.76rem; color:#94a3b8;"></div>
          </div>
        </div>
        <div class="deco-picker-grid" id="epDecoPickerGrid"></div>
        <input id="epName" class="input" maxlength="32" placeholder="ชื่อที่แสดง" oninput="updateEditPreview()">
        <input id="epBio" class="input" maxlength="120" placeholder="คำแนะนำตัว" oninput="updateEditPreview()">
        <div style="display:flex; gap:8px; margin-bottom:8px;">
          <input type="file" id="epFile" accept="image/*" style="font-size:0.75rem; flex:1;" onchange="previewEpImg(this,'av')">
          <button class="btn btn-dark" style="padding:4px 9px; font-size:0.74rem;" onclick="draftAv=''; updateEditPreview();">รีเซ็ตรูป</button>
        </div>
        <div style="display:flex; gap:8px; margin-bottom:10px;">
          <input type="file" id="epBannerFile" accept="image/*" style="font-size:0.75rem; flex:1;" onchange="previewEpImg(this,'banner')">
          <button class="btn btn-dark" style="padding:4px 9px; font-size:0.74rem;" onclick="draftBanner=''; updateEditPreview();">ลบแบนเนอร์</button>
        </div>
        <div style="display:flex; gap:8px; justify-content:flex-end;">
          <button class="btn btn-dark" onclick="document.getElementById('editModal').style.display='none';">ยกเลิก</button>
          <button class="btn btn-green" onclick="saveProfile()">💾 บันทึก</button>
        </div>
      </div>
    </div>

    <div class="user-hover-card" id="userHoverCard">
      <div class="uhc-banner" id="uhcBanner"></div>
      <div class="uhc-body">
        <div class="uhc-avatar-wrap">
          <img id="uhcAvatar" src="" referrerpolicy="no-referrer">
          <div class="avatar-deco-overlay" id="uhcAvatarDeco"></div>
        </div>
        <div>
          <strong id="uhcName">-</strong>
          <span class="provider-pill discord" id="uhcProvider">💬 Discord</span>
        </div>
        <div id="uhcBio" style="background:#1e1f22; border-radius:8px; padding:6px; font-size:0.76rem; margin:6px 0; display:none;"></div>
        <div id="uhcRoles" style="display:flex; flex-wrap:wrap; gap:4px; margin-top:6px;"></div>
        <div class="bgt-ach-showcase" id="uhcAchShowcase"></div>
        <div style="display:flex; justify-content:space-between; background:#1e1f22; border-radius:8px; padding:6px 10px; margin-top:8px; font-size:0.76rem; color:#fde68a;">
          <span id="uhcHeartsStat">❤️ 0</span>
          <span id="uhcDonateStat">🎁 ฿0</span>
        </div>
        <div id="uhcAdminModBar" style="display:none; gap:6px; margin-top:8px;"></div>
      </div>
    </div>

    <div class="proto-box ${startMin === "1" ? "min" : ""}" id="protoBox">
      <div class="proto-card">
        <span class="proto-tag">PROTO-AI</span>
        <button class="proto-min-btn" onclick="setProtoMin(true)">−</button>
        <div class="proto-stage" onclick="pokeProto()">
          <img id="protoImg" src="images/proto_idle.png" onerror="this.src='images/mascot.png'">
        </div>
        <div class="proto-bubble" onclick="playClickSound(); nextProtoLine()">
          <span id="protoTxt">ระบบพร้อมทำงานแล้วครับ! 🤖💙</span>
        </div>
      </div>
      <button class="proto-fab" onclick="setProtoMin(false)">
        <img src="images/proto_idle.png" onerror="this.src='images/mascot.png'">
      </button>
    </div>`;
  document.body.appendChild(extra);

  const c = document.querySelector(".container");
  if (c && page !== "login") {
    const f = document.createElement("footer");
    f.className = "bgt-modern-footer";
    f.innerHTML = `
      <div class="bmf-grid">
        <div class="bmf-col">
          <strong style="color:#fff;">Ben the Game Translator</strong>
          <p style="font-size:0.8rem; color:#94a3b8; margin:4px 0 0;">เว็บชุมชนคนรักเกมแปลไทย เล่นฟรี 100% ได้รับอนุญาตจากผู้พัฒนาต้นฉบับครับ 🐾</p>
        </div>
        <div class="bmf-col">
          <h4>✨ เมนู</h4>
          <a href="index.html">🏠 หน้าหลัก</a>
          <a href="games.html">🎮 เกม & ขอเกม</a>
          <a href="events.html">🎉 กิจกรรม & กาชา</a>
          <a href="rank.html">🏆 กระดานอันดับ</a>
        </div>
        <div class="bmf-col">
          <h4>💬 ช่องทางหลัก</h4>
          <a href="https://ben-the-game-translator.itch.io/" target="_blank">🎮 itch.io</a>
          <a href="https://x.com/Benzielovely" target="_blank">𝕏 @Benzielovely</a>
          <a href="https://discord.gg/xCvMpAcR74" target="_blank">💬 Discord</a>
        </div>
      </div>
      <div class="bmf-bottom">
        <span>© 2026 Ben the Game Translator</span>
        <span>เล่นฟรี 100% ไม่ใช้ Discord ก็ใช้งานได้ ✨</span>
      </div>`;
    c.appendChild(f);
  }
}

function toggleMenu(e) {
  e.stopPropagation();
  playClickSound();
  document.getElementById("navDrop")?.classList.toggle("open");
}

document.addEventListener("click", e => {
  if (!e.target.closest("#navUserBox")) document.getElementById("navDrop")?.classList.remove("open");
  if (!e.target.closest("#userHoverCard") && !e.target.closest("[data-uid]")) {
    const hc = document.getElementById("userHoverCard");
    if (hc) hc.style.display = "none";
  }
});

// =========================================================================
// 🔐 Auth, Profile Editor, Checkin & Hover Card
// =========================================================================

function startDiscordLogin() {
  sessionStorage.setItem("bgt_ret", getPage() !== "login" ? location.href : "index.html");
  const params = new URLSearchParams({
    client_id: DISCORD_CLIENT_ID,
    redirect_uri: DISCORD_REDIRECT_URI,
    response_type: "token",
    scope: "identify guilds.members.read",
    state: Math.random().toString(36).slice(2)
  });
  location.href = `https://discord.com/oauth2/authorize?${params}`;
}

async function startGoogleLogin() {
  try {
    const r = await firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider());
    setAuthUser({
      id: "g_" + r.user.uid,
      name: r.user.displayName || "Google User",
      avatarUrl: r.user.photoURL,
      roleTier: 0,
      provider: "google"
    }, true);
  } catch (e) {
    toast("ล็อกอินไม่สำเร็จ: " + e.message);
  }
}

async function startFacebookLogin() {
  try {
    const r = await firebase.auth().signInWithPopup(new firebase.auth.FacebookAuthProvider());
    setAuthUser({
      id: "fb_" + r.user.uid,
      name: r.user.displayName || "FB User",
      avatarUrl: r.user.photoURL,
      roleTier: 0,
      provider: "facebook"
    }, true);
  } catch (e) {
    toast("ล็อกอินไม่สำเร็จ: " + e.message);
  }
}

function bgtLogout() {
  flushPendingFarmPoints();
  localStorage.removeItem("bgt_discord_token_v1");
  firebase.auth?.().signOut().catch(() => {});
  currentUser = null;
  document.getElementById("navLoginBtn").style.display = "inline-block";
  document.getElementById("navUserBox").style.display = "none";
  window.onAuthUpdated?.(null);
  toast("ออกจากระบบเรียบร้อย");
}

async function fetchDiscordUser(token) {
  const res = await fetch(`${DISCORD_API}/users/@me`, { headers: { Authorization: "Bearer " + token } });
  if (!res.ok) throw new Error("Token expired");
  const u = await res.json();
  const uid = String(u.id);
  let roleTier = 0;
  let isAdmin = false;
  let nick = null;

  try {
    const mr = await fetch(`${DISCORD_API}/users/@me/guilds/${DISCORD_GUILD_ID}/member`, {
      headers: { Authorization: "Bearer " + token }
    });
    if (mr.ok) {
      const m = await mr.json();
      const roles = m.roles || [];
      nick = m.nick;
      isAdmin = roles.includes(VOTE_ADMIN_ROLE_ID);
      for (const r of ROLE_TIERS) {
        if (roles.includes(r.id)) {
          roleTier = r.tier;
          break;
        }
      }
      localStorage.setItem("bgt_discord_member_cache_v1_" + uid, JSON.stringify({ roleTier, isAdmin, nick }));
    } else {
      const c = JSON.parse(localStorage.getItem("bgt_discord_member_cache_v1_" + uid) || "null");
      if (c) {
        roleTier = c.roleTier || 0;
        isAdmin = !!c.isAdmin;
        nick = c.nick || null;
      }
    }
  } catch (e) {}

  const av = u.avatar
    ? `https://cdn.discordapp.com/avatars/${uid}/${u.avatar}.png?size=128`
    : "https://cdn.discordapp.com/embed/avatars/0.png";

  return {
    id: uid,
    name: nick || u.global_name || u.username,
    avatarUrl: av,
    roleTier,
    isVoteAdmin: isAdmin,
    provider: "discord"
  };
}

async function refreshDiscordRole() {
  const raw = localStorage.getItem("bgt_discord_token_v1");
  if (!raw) return toast("⚠️ กรุณาล็อกอิน Discord ใหม่ครับ");
  try {
    setAuthUser(await fetchDiscordUser(JSON.parse(raw).token));
    toast("🔄 รีเฟรชยศแล้ว!");
  } catch (e) {
    toast("⚠️ รีเฟรชไม่สำเร็จ");
  }
}

function updateNavEcoUI() {
  if (!currentUser) return;
  const pts = getUserEcoData(currentUser.id).points;
  const np = document.getElementById("navPts");
  const nt = document.getElementById("ndAchTag");
  if (np) np.textContent = `${POINT_UNIT} ${fmtShort(pts)}`;
  if (nt) nt.textContent = `${POINT_UNIT} ${fmtShort(pts)}`;
}

function setAuthUser(profile, redirectHome = false) {
  const u = usersCache[profile.id] || {};
  profile.provider = getProviderMeta(profile.id, profile.provider || u.provider).key;
  profile.displayName = u.customName || profile.name;
  profile.displayAvatar = u.customAvatar || profile.avatarUrl || "https://cdn.discordapp.com/embed/avatars/0.png";
  profile.roleTier = getTier(profile.roleTier, u.donateAmount);
  currentUser = profile;

  const info = roleMeta(profile.roleTier);
  db?.ref("users/" + profile.id).update({
    name: profile.name,
    avatarUrl: profile.avatarUrl || "",
    provider: profile.provider,
    roleTier: profile.roleTier,
    lastSeen: firebase.database.ServerValue.TIMESTAMP
  });

  document.getElementById("navLoginBtn").style.display = "none";
  document.getElementById("navUserBox").style.display = "flex";
  document.getElementById("navAv").src = profile.displayAvatar;
  document.getElementById("navNm").textContent = profile.displayName;
  document.getElementById("navRole").textContent = info.name;
  document.getElementById("ndUserName").textContent = profile.displayName;
  document.getElementById("ndUserRole").textContent = info.name;

  const frame = document.getElementById("navAvatarFrame");
  frame.className = "nav-avatar-frame" + (profile.roleTier === 99 ? " tier-99" : "") + (u.devSupporter ? " dev-patron-frame" : "");
  applyAvatarDecoration(document.getElementById("navAvatarDeco"), u.avatarDecoration || "none");

  document.getElementById("ndRefreshRoleBtn").style.display = profile.provider === "discord" ? "flex" : "none";
  document.getElementById("navTestCurseBtn").style.display = profile.isVoteAdmin ? "flex" : "none";
  document.getElementById("ndCheckinTag").textContent = u.lastCheckinDate === todayTH(0) ? `เช็กอินแล้ว (${u.checkinStreak || 1}d)` : "รับ +200 💠";

  updateNavEcoUI();
  checkAutoAchievements();
  window.onAuthUpdated?.(profile);
  if (redirectHome && getPage() === "login") location.href = "index.html";
}

function adminTestCurseKing() {
  if (currentUser?.isVoteAdmin) {
    sessionStorage.setItem("bgt_admin_test_ck", "1");
    location.href = "eval.html";
  }
}

let draftAv = null;
let draftBanner = null;
let draftDeco = "none";

function openEditProfile() {
  if (!currentUser) return (location.href = "login.html");
  const u = usersCache[currentUser.id] || {};
  draftAv = u.customAvatar || "";
  draftBanner = u.bannerUrl || "";
  draftDeco = u.avatarDecoration || "none";
  document.getElementById("epName").value = u.customName || currentUser.name;
  document.getElementById("epBio").value = u.bio || "";

  const grid = document.getElementById("epDecoPickerGrid");
  grid.innerHTML = "";
  AVATAR_DECORATIONS.forEach(d => {
    const unl = isDecorationUnlocked(d.id, u, currentUser.id);
    const hide = !unl && d.isSecret;
    const c = document.createElement("div");
    c.className = "deco-choice-card" + (unl ? "" : " locked") + (draftDeco === d.id ? " selected" : "");
    c.innerHTML = `
      <div style="font-size:0.58rem; color:#fde047;">${hide ? "???" : d.rarityLabel}</div>
      <div class="deco-choice-preview"><div class="avatar-deco-overlay">${unl ? d.svg : ""}</div></div>
      <div style="font-size:0.7rem; font-weight:700;">${unl ? d.name : (hide ? "⬛ ???" : "🔒 " + d.name)}</div>
      <div style="font-size:0.6rem; color:#94a3b8;">${hide ? "???" : d.reqText}</div>`;
    c.onclick = () => {
      if (!unl) return toast(`🔒 ${hide ? "???" : d.reqText}`);
      draftDeco = d.id;
      openEditProfile();
    };
    grid.appendChild(c);
  });

  updateEditPreview();
  document.getElementById("editModal").style.display = "flex";
}

function updateEditPreview() {
  if (!currentUser) return;
  document.getElementById("epPreviewName").textContent = document.getElementById("epName").value.trim() || currentUser.name;
  document.getElementById("epPreviewBio").textContent = document.getElementById("epBio").value.trim() || "ยังไม่มีคำแนะนำตัว...";
  document.getElementById("epPreviewAv").src = draftAv || currentUser.avatarUrl;
  applyAvatarDecoration(document.getElementById("epPreviewDeco"), draftDeco);
  applyBannerStyle(document.getElementById("epPreviewBanner"), draftBanner);
}

function previewEpImg(inp, type) {
  const f = inp.files?.[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = ev => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      const tw = type === "av" ? 128 : 900;
      const th = type === "av" ? 128 : 270;
      c.width = tw;
      c.height = th;
      const sc = Math.max(tw / img.width, th / img.height);
      c.getContext("2d").drawImage(img, (tw - img.width * sc) / 2, (th - img.height * sc) / 2, img.width * sc, img.height * sc);
      if (type === "av") draftAv = c.toDataURL("image/jpeg", 0.78);
      else draftBanner = c.toDataURL("image/webp", 0.84);
      updateEditPreview();
    };
    img.src = ev.target.result;
  };
  r.readAsDataURL(f);
}

function saveProfile() {
  if (!db || !currentUser) return;
  if (usersCache[currentUser.id]?.profileBanned) return toast("🚫 บัญชีนี้ถูกจำกัดสิทธิ์การแก้ไขโปรไฟล์");
  const customName = document.getElementById("epName").value.trim().slice(0, 32) || null;
  const bio = document.getElementById("epBio").value.trim().slice(0, 120) || null;
  db.ref("users/" + currentUser.id).update({
    customName,
    bio,
    customAvatar: draftAv || null,
    bannerUrl: draftBanner || null,
    avatarDecoration: draftDeco !== "none" ? draftDeco : null
  }).then(() => {
    document.getElementById("editModal").style.display = "none";
    toast("💾 บันทึกโปรไฟล์แล้ว!");
  });
}

function claimCheckin() {
  if (!currentUser) return (location.href = "login.html");
  const u = usersCache[currentUser.id] || {};
  const today = todayTH(0);
  const yest = todayTH(-1);
  if (u.lastCheckinDate === today) return toast(`✅ วันนี้เช็กอินแล้ว (สตรีค ${u.checkinStreak || 1} วัน)`);

  const streak = u.lastCheckinDate === yest ? (Number(u.checkinStreak) || 0) + 1 : 1;
  const days = (Number(u.totalCheckins) || 0) + 1;
  const effTier = getTier(currentUser.roleTier, u.donateAmount);
  const dBonus = effTier >= 4 ? 500 : effTier === 3 ? 350 : effTier === 2 ? 200 : effTier === 1 ? 100 : 0;
  const pts = 200 + Math.min(streak, 10) * 10 + dBonus;
  const h = 50 + Math.min(streak, 7) * 10;

  const up = {
    [`users/${currentUser.id}/lastCheckinDate`]: today,
    [`users/${currentUser.id}/checkinStreak`]: streak,
    [`users/${currentUser.id}/totalCheckins`]: days,
    [`users/${currentUser.id}/pawPoints`]: firebase.database.ServerValue.increment(pts),
    [`users/${currentUser.id}/heartsClicked`]: firebase.database.ServerValue.increment(h),
    bgt_hearts: firebase.database.ServerValue.increment(h)
  };
  if (days === 1 && !u.avatarDecoration) up[`users/${currentUser.id}/avatarDecoration`] = "fox_ears";

  db.ref().update(up).then(() => {
    playMilestoneFanfare();
    toast(`🎉 เช็กอินวันที่ ${days} รับ +${pts} 💠 และ +${h} ❤️!`);
  });
}

function showUserHoverCard(uid, anchorEl) {
  const card = document.getElementById("userHoverCard");
  if (!card || !uid) return;
  const u = usersCache[uid] || {};
  const prov = getProviderMeta(uid, u.provider);
  const tier = getTier(u.roleTier, u.donateAmount);
  const rInfo = roleMeta(tier);
  const lvInfo = getLevelData(u.heartsClicked || 0);

  applyBannerStyle(document.getElementById("uhcBanner"), u.bannerUrl || "");
  document.getElementById("uhcAvatar").src = u.customAvatar || u.avatarUrl || "https://cdn.discordapp.com/embed/avatars/0.png";
  applyAvatarDecoration(document.getElementById("uhcAvatarDeco"), u.avatarDecoration || "none");
  document.getElementById("uhcName").textContent = u.customName || u.name || "สมาชิก BGT";
  document.getElementById("uhcProvider").className = "provider-pill " + prov.key;
  document.getElementById("uhcProvider").textContent = prov.label;

  const bioEl = document.getElementById("uhcBio");
  bioEl.textContent = u.bio || "";
  bioEl.style.display = u.bio ? "block" : "none";

  const roles = document.getElementById("uhcRoles");
  roles.innerHTML = `<span class="role-pill tier-${tier}">${rInfo.name}</span> <span class="title-pill ${lvInfo.rarityClass}">${lvInfo.badge}</span>`;
  if (u.devSupporter) roles.innerHTML += `<span class="dev-patron-pill">🕊️💎 ผู้สร้าง</span>`;
  const hm = getHorrorRoleMeta(getHorrorTierOfUser(u, uid));
  if (hm) roles.innerHTML += `<span class="secret-horror-pill ${hm.cls}">${hm.name}</span>`;

  renderAchShowcaseInto("uhcAchShowcase", uid);
  document.getElementById("uhcHeartsStat").textContent = `❤️ ${fmtShort(u.heartsClicked || 0)}`;
  document.getElementById("uhcDonateStat").textContent = `🎁 ฿${fmt(u.donateAmount || 0)}`;

  const mod = document.getElementById("uhcAdminModBar");
  if (currentUser?.isVoteAdmin) {
    mod.style.display = "flex";
    mod.innerHTML = `
      <button class="btn btn-primary" style="flex:1; padding:4px; font-size:0.72rem;" onclick="db.ref('users/${uid}').update({customName:null,customAvatar:null,bannerUrl:null,bio:null}).then(()=>toast('🧹 ล้างแล้ว'))">🧹 ล้างรูป/ชื่อ</button>
      <button class="btn btn-dark" style="flex:1; padding:4px; font-size:0.72rem;" onclick="db.ref('users/${uid}/profileBanned').set(${!u.profileBanned}).then(()=>toast('อัปเดตแบนแล้ว'))">${u.profileBanned ? "✅ ปลดแบน" : "🚫 แบน"}</button>`;
  } else {
    mod.style.display = "none";
  }

  card.style.display = "block";
  const r = anchorEl.getBoundingClientRect();
  card.style.left = (r.right + 312 < innerWidth ? r.right + 10 : Math.max(12, r.left - 310)) + "px";
  card.style.top = Math.min(innerHeight - 310, Math.max(70, r.top)) + "px";
}

document.addEventListener("click", e => {
  if (e.target.closest("#userHoverCard") || e.target.closest("button, a, input")) return;
  const t = e.target.closest("[data-uid]");
  if (t?.dataset.uid) showUserHoverCard(t.dataset.uid, t);
});

function buildLbRow(rank, id, u, scoreText) {
  const row = document.createElement("div");
  row.className = "lb-row" + (rank <= 3 ? " rank-" + rank : "") + (currentUser?.id === id ? " me" : "");
  row.dataset.uid = id;

  const tier = getTier(u.roleTier, u.donateAmount);
  const rInfo = roleMeta(tier);
  const lvInfo = getLevelData(u.heartsClicked || 0);
  const av = u.customAvatar || u.avatarUrl || "https://cdn.discordapp.com/embed/avatars/0.png";
  const eco = getUserEcoData(id);
  const pinned = eco.achPinned.filter(aid => eco.achUnlocked[aid]).slice(0, 3);
  const pinnedHtml = pinned.map(aid => {
    const m = BGT_ACHIEVEMENTS.find(x => x.id === aid);
    return m ? `<span class="lb-medal-chip"><span class="lb-hex-mini">${m.icon}</span>${esc(m.title)}</span>` : "";
  }).join("");

  row.innerHTML = `
    <div class="lb-rank">${rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : "#" + rank}</div>
    <div class="lb-avatar-wrap">
      <img class="lb-avatar" src="${av}" referrerpolicy="no-referrer">
      <div class="avatar-deco-overlay"></div>
    </div>
    <div class="lb-meta">
      <div class="lb-name">${esc(u.customName || u.name || "สมาชิก")}</div>
      <div class="lb-badges-wrap">
        <span class="role-pill tier-${tier}" style="font-size:0.68rem;">${rInfo.name}</span>
        <span class="title-pill ${lvInfo.rarityClass}" style="font-size:0.68rem;">${lvInfo.badge}</span>
      </div>
      ${pinnedHtml ? `<div class="lb-ach-row">${pinnedHtml}</div>` : ""}
    </div>
    <div class="lb-score">${scoreText}</div>`;

  applyAvatarDecoration(row.querySelector(".avatar-deco-overlay"), u.avatarDecoration || "none");
  return row;
}

function renderPodiumStage(stageId, list, fmtFn, emptyMsg) {
  const stage = document.getElementById(stageId);
  if (!stage) return;
  const top3 = list.slice(0, 3);
  if (!top3.length) {
    stage.innerHTML = `<div class="item-sub" style="text-align:center; width:100%;">${emptyMsg}</div>`;
    return;
  }

  const slots = [{ r: 2, m: "🥈", x: top3[1] }, { r: 1, m: "🥇", x: top3[0] }, { r: 3, m: "🥉", x: top3[2] }].filter(s => s.x);
  stage.innerHTML = slots.map(s => {
    const u = s.x.u || {};
    const lvInfo = getLevelData(u.heartsClicked || 0);
    const av = u.customAvatar || u.avatarUrl || "https://cdn.discordapp.com/embed/avatars/0.png";
    const crownHtml = s.r === 1 ? `<span class="podium-crown">👑</span><span class="podium-flame left">🔥</span><span class="podium-flame right">🔥</span>` : "";
    return `
      <div class="podium-slot p-${s.r}" data-uid="${s.x.id}">
        <div class="podium-avatar-wrap">
          ${crownHtml}
          <img class="podium-av" src="${av}" referrerpolicy="no-referrer">
          <div class="avatar-deco-overlay"></div>
        </div>
        <div class="podium-name">${esc(u.customName || u.name || "User")}</div>
        <div class="podium-lv ${lvInfo.rarityClass}">Lv.${fmt(lvInfo.level)}</div>
        <div class="podium-score">${fmtFn(u)}</div>
        <div class="podium-pillar">${s.m}</div>
      </div>`;
  }).join("");

  slots.forEach((s, i) => applyAvatarDecoration(stage.querySelectorAll(".avatar-deco-overlay")[i], s.x.u?.avatarDecoration || "none"));
}

function setupCollapsibleAdminPanel(id, label) {
  const p = document.getElementById(id);
  if (!p || p.dataset.cb) return;
  p.dataset.cb = "1";
  const b = document.createElement("button");
  b.type = "button";
  b.id = id + "_ToggleBtn";
  b.className = "bgt-admin-collapse-btn";
  b.style.display = "none";
  b.innerHTML = `<span>${label}</span><span>▾ เปิดแผง</span>`;
  let open = false;
  b.onclick = () => {
    open = !open;
    p.style.display = open ? "block" : "none";
    b.lastElementChild.textContent = open ? "▴ พับเก็บ" : "▾ เปิดแผง";
  };
  p.parentNode.insertBefore(b, p);
}

function startSnow() {
  const c = document.getElementById("snowCanvas");
  if (!c) return;
  const ctx = c.getContext("2d");
  const res = () => {
    c.width = innerWidth;
    c.height = innerHeight;
  };
  res();
  addEventListener("resize", res);

  const flakes = Array.from({ length: innerWidth < 768 ? 24 : 65 }, () => ({
    x: Math.random() * c.width,
    y: Math.random() * c.height,
    r: Math.random() * 3 + 1.3,
    v: Math.random() * 1.1 + 0.4,
    ang: Math.random() * 6.28,
    gold: Math.random() < 0.25
  }));

  (function loop() {
    if (!document.hidden && fxOn) {
      ctx.clearRect(0, 0, c.width, c.height);
      const lk = !isHorrorTriggered && isLoyKrathongActive();
      for (const f of flakes) {
        f.ang += 0.015;
        f.y += isHorrorTriggered ? f.v * 2.5 : lk ? -f.v * 0.65 : f.v;
        f.x += Math.sin(f.ang) * 0.4;
        if (lk && f.y < -15) {
          f.y = c.height + 15;
          f.x = Math.random() * c.width;
        } else if (!lk && f.y > c.height + 15) {
          f.y = -10;
          f.x = Math.random() * c.width;
        }
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, 6.28);
        ctx.fillStyle = isHorrorTriggered
          ? "rgba(220,20,20,0.88)"
          : lk ? "rgba(251,146,60,0.85)" : f.gold ? "rgba(253,224,71,0.9)" : "rgba(255,255,255,0.85)";
        ctx.fill();
      }
    }
    requestAnimationFrame(loop);
  })();
}

window.addEventListener("DOMContentLoaded", async () => {
  if (localStorage.getItem("bgt_site_lang_v1") === "en") {
    document.cookie = "googtrans=/th/en; path=/;";
  }
  buildShell();
  startSnow();
  initProtoLoop();

  if (typeof firebase !== "undefined") {
    if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
    db = firebase.database();
    db.ref("users").on("value", s => {
      usersCache = s.val() || {};
      if (currentUser) setAuthUser(currentUser);
      window.onUsersUpdated?.(usersCache);
    });
    db.ref("itch_stats").on("value", s => {
      itchCache = s.val();
      window.onItchUpdated?.(itchCache);
    });
    db.ref("translation_projects").on("value", s => {
      projectsCache = s.val() || {};
      window.onProjectsUpdated?.(projectsCache);
    });
  }

  if (location.hash.includes("access_token=")) {
    const p = new URLSearchParams(location.hash.slice(1));
    history.replaceState(null, "", location.pathname);
    const tk = p.get("access_token");
    const exp = parseInt(p.get("expires_in") || "604800", 10);
    if (tk) {
      localStorage.setItem("bgt_discord_token_v1", JSON.stringify({ token: tk, expiresAt: Date.now() + exp * 1000 }));
      try {
        setAuthUser(await fetchDiscordUser(tk));
        const ret = sessionStorage.getItem("bgt_ret");
        sessionStorage.removeItem("bgt_ret");
        if (ret && !ret.includes("login.html") && ret !== location.href) return (location.href = ret);
      } catch (e) {}
    }
  } else {
    const raw = localStorage.getItem("bgt_discord_token_v1");
    if (raw) {
      try {
        const obj = JSON.parse(raw);
        if (obj && Date.now() < obj.expiresAt) setAuthUser(await fetchDiscordUser(obj.token));
      } catch (e) {}
    } else {
      firebase.auth?.().onAuthStateChanged(u => {
        if (u && !currentUser) {
          const fb = u.providerData?.[0]?.providerId === "facebook.com";
          setAuthUser({
            id: (fb ? "fb_" : "g_") + u.uid,
            name: u.displayName || "User",
            avatarUrl: u.photoURL,
            roleTier: 0,
            provider: fb ? "facebook" : "google"
          });
        }
      });
    }
  }

  const cursed = localStorage.getItem("bgt_horror_cursed_v4") === "1" || ["1", "2"].includes(localStorage.getItem("bgt_ck_active_phase_v1"));
  if (cursed && getPage() !== "eval") return (location.href = "eval.html");
  window.onBgtReady?.();
});
