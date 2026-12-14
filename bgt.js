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

const ROLE_TIERS = [
  { tier: 99, id: VOTE_ADMIN_ROLE_ID, name: "🌌👑 ผู้สร้างจักรวาล BGT" },
  { tier: 4, id: "1548678245992628315", name: "👑 ภาคีผู้พิทักษ์นิรันดร์" },
  { tier: 3, id: "1418677630202286253", name: "💖 ผู้พิทักษ์หัวใจ" },
  { tier: 2, id: "1484865657467043941", name: "📜 ผู้ร่วมจารึก" },
  { tier: 1, id: "1388418421959561220", name: "🦴 ผู้สนับสนุนทั่วไป" },
  { tier: 0, id: "", name: "✨ สมาชิกชุมชน BGT" }
];

const BGT_GAMES = [
  { name: "[VN] Tavern of Spear", img: "images/tavern.jpg" },
  { name: "[VN] Promises to Keep", img: "images/promises.jpg" },
  { name: "[RPG] Grove", img: "images/grove.jpg" },
  { name: "[VN] Arches", img: "images/arches.jpg" },
  { name: "[VN] Echo", img: "images/echo.jpg" },
  { name: "[VN] 2 Hours", img: "images/2hours.jpg" },
  { name: "[VN] Temptation's Ballad", img: "images/temptation.jpg" },
  { name: "[VN] Repeat", img: "images/repeat.jpg" },
  { name: "[VN] Do Not Kill Me Jacob Extra", img: "images/jacob.jpg" },
  { name: "[VN] After Class", img: "images/afterclass.jpg" },
  { name: "[VN] Flaming Flagon", img: "images/flagon.jpg" },
  { name: "[VN] The Smoke Room", img: "images/smoke.jpg" }
];

let db = null, currentUser = null, usersCache = {}, itchCache = null, audioCtx = null;
let darkMode = localStorage.getItem("bgt_dark_mode") !== "0";
let fxOn = localStorage.getItem("bgt_genki_fx") !== "0";
let soundOn = localStorage.getItem("bgt_sound_on") !== "0";

const fmt = n => (Number(n) || 0).toLocaleString();
const fmtShort = n => { const v = Number(n) || 0; return v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : v >= 1e3 ? (v / 1e3).toFixed(1) + "K" : fmt(v); };
const esc = s => { const d = document.createElement("div"); d.textContent = String(s || ""); return d.innerHTML; };
const todayTH = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const getLv = h => Math.max(1, Math.floor(Math.pow((Number(h) || 0) / 10, 0.42)) + 1);
const getPage = () => (location.pathname.split("/").pop() || "index.html").replace(".html", "") || "index";

function toast(msg) {
  const el = document.getElementById("toastMsg");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("show"), 3000);
}

function blip(freq = 820) {
  if (!soundOn) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = "triangle"; o.frequency.setValueAtTime(freq, audioCtx.currentTime);
    g.gain.setValueAtTime(0.07, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.08);
    o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.09);
  } catch (e) {}
}

function getTier(baseTier, donateAmt) {
  if (Number(baseTier) === 99) return 99;
  const d = Number(donateAmt) || 0;
  const dt = d >= 1000 ? 4 : d >= 500 ? 3 : d >= 300 ? 2 : d > 0 ? 1 : 0;
  return Math.max(Number(baseTier) || 0, dt);
}
const roleMeta = t => ROLE_TIERS.find(r => r.tier === t) || ROLE_TIERS[ROLE_TIERS.length - 1];

// Navbar, Snow, Audio, PROTO-AI, Modals
function buildShell() {
  document.body.classList.toggle("bgt-dark-mode", darkMode);
  document.body.classList.toggle("bgt-no-fx", !fxOn);
  const page = getPage();
  const links = [
    ["index", "index.html", "🏠 หน้าหลัก"],
    ["games", "games.html", "🎮 เกม & ขอเกม"],
    ["events", "events.html", "🎉 กิจกรรม & กาชา"],
    ["rank", "rank.html", "🏆 อันดับ"],
    ["eval", "eval.html", "📝 ประเมินเกม"],
    ["support", "support.html", "🎁 สนับสนุน"]
  ];

  const sc = document.createElement("canvas"); sc.id = "snowCanvas"; document.body.prepend(sc);
  const au = document.createElement("audio"); au.id = "bgmAudio"; au.src = "images/bgm1.mp3"; au.loop = true; document.body.prepend(au);

  const nav = document.createElement("nav");
  nav.className = "top-navbar";
  nav.innerHTML = `
    <div class="nav-left">
      <a href="index.html"><img src="images/logo.png" class="nav-logo" onerror="this.src='logo.png'"></a>
      <div class="nav-links">
        ${links.map(([k, href, txt]) => `<a href="${href}" class="nav-tab ${page === k ? "active" : ""}">${txt}</a>`).join("")}
      </div>
    </div>
    <div class="nav-right">
      <button type="button" class="nav-btn nav-mini" id="bgmBtn" onclick="toggleBgm()">🔇</button>
      <a href="login.html" class="nav-btn" id="navLoginBtn">🔐 ล็อกอิน</a>
      <div id="navUserBox" style="display:none; align-items:center; gap:6px;">
        <span class="pill" id="navPts">💠 0</span>
        <button type="button" class="nav-user-pill" onclick="toggleMenu(event)">
          <img id="navAv" src="" referrerpolicy="no-referrer"><span id="navNm">-</span> ▾
        </button>
        <div class="nav-dropdown" id="navDrop">
          <button type="button" class="nd-item" onclick="claimCheckin()">📅 เช็กอินรายวัน <span class="pill">+แต้ม</span></button>
          <button type="button" class="nd-item" onclick="openEditProfile()">✏️ แก้ไขชื่อ/Bio</button>
          <button type="button" class="nd-item" onclick="toggleTheme()">🌗 สลับธีม (มืด/สว่าง)</button>
          <button type="button" class="nd-item" onclick="toggleFx()">❄️ เปิด/ปิดหิมะ</button>
          <button type="button" class="nd-item" style="color:#fca5a5;" onclick="bgtLogout()">🚪 ออกจากระบบ</button>
        </div>
      </div>
    </div>
  `;
  document.body.prepend(nav);

  const extra = document.createElement("div");
  extra.innerHTML = `
    <div class="toast-msg" id="toastMsg"></div>
    <div class="modal-overlay" id="editModal" onclick="if(event.target===this)this.style.display='none';">
      <div class="modal-box">
        <h3 style="margin:0 0 10px; color:#fde047;">✏️ แต่งโปรไฟล์</h3>
        <input id="epName" class="input" maxlength="32" placeholder="ชื่อที่แสดง">
        <input id="epBio" class="input" maxlength="120" placeholder="คำแนะนำตัวสั้นๆ">
        <div style="display:flex; gap:8px; justify-content:flex-end;">
          <button type="button" class="btn btn-dark" onclick="document.getElementById('editModal').style.display='none';">ยกเลิก</button>
          <button type="button" class="btn btn-green" onclick="saveProfile()">💾 บันทึก</button>
        </div>
      </div>
    </div>
    <div class="proto-box" id="protoBox">
      <div class="proto-card">
        <button type="button" class="proto-min-btn" onclick="document.getElementById('protoBox').classList.add('min')">−</button>
        <img src="images/proto_idle.png" onerror="this.src='images/mascot.png'" onclick="blip(980);toast('บี๊บ~ สู้ๆ นะครับเจ้านาย! 🤖💙')">
        <div class="proto-bubble" id="protoBubble" onclick="blip();nextProtoTip()">ยินดีต้อนรับสู่ BGT! แตะเปลี่ยนหน้าด้านบนได้เลย 🤖✨</div>
      </div>
      <button type="button" class="proto-fab" onclick="document.getElementById('protoBox').classList.remove('min')">
        <img src="images/proto_idle.png" onerror="this.src='images/mascot.png'">
      </button>
    </div>
  `;
  document.body.appendChild(extra);

  const c = document.querySelector(".container");
  if (c && page !== "login") {
    const f = document.createElement("footer");
    f.className = "bgt-footer";
    f.innerHTML = `<div>© 2026 Ben the Game Translator • เล่นฟรี 100% 🐾</div><div><a href="index.html">หน้าหลัก</a><a href="games.html">เกม & ขอเกม</a><a href="events.html">กิจกรรม & กาชา</a><a href="support.html">สนับสนุน</a></div>`;
    c.appendChild(f);
  }
}

function toggleMenu(e) { e.stopPropagation(); blip(); document.getElementById("navDrop").classList.toggle("open"); }
document.addEventListener("click", e => { if (!e.target.closest("#navUserBox")) document.getElementById("navDrop")?.classList.remove("open"); });
function toggleTheme() { darkMode = !darkMode; localStorage.setItem("bgt_dark_mode", darkMode ? "1" : "0"); document.body.classList.toggle("bgt-dark-mode", darkMode); }
function toggleFx() { fxOn = !fxOn; localStorage.setItem("bgt_genki_fx", fxOn ? "1" : "0"); document.body.classList.toggle("bgt-no-fx", !fxOn); }
function toggleBgm() {
  const au = document.getElementById("bgmAudio"), b = document.getElementById("bgmBtn");
  if (!au) return;
  if (au.paused) { au.volume = 0.35; au.play().then(() => { b.textContent = "🔊"; }).catch(() => toast("แตะอีกครั้งเพื่อเล่นเพลง 🎵")); }
  else { au.pause(); b.textContent = "🔇"; }
}

const PROTO_TIPS = ["กดเช็กอินรายวันที่เมนูโปรไฟล์เพื่อรับผลึกฟรีทุกวันนะ! 💠", "แวะไปหมุนกาชาปองที่หน้า 'กิจกรรม & กาชา' ลุ้น 100,000 💠 ได้เลย!", "อยากให้แปลเกมไหน ไปกดขอเกมได้ที่หน้า 'เกม & ขอเกม' ครับ 🎮"];
let _tipIdx = 0;
function nextProtoTip() { const el = document.getElementById("protoBubble"); if (el) el.textContent = PROTO_TIPS[_tipIdx++ % PROTO_TIPS.length]; }

// Auth
function startDiscordLogin() {
  const cur = getPage();
  sessionStorage.setItem("bgt_ret", cur !== "login" ? location.href : "index.html");
  const st = Math.random().toString(36).slice(2);
  location.href = `https://discord.com/oauth2/authorize?${new URLSearchParams({ client_id: DISCORD_CLIENT_ID, redirect_uri: DISCORD_REDIRECT_URI, response_type: "token", scope: "identify guilds.members.read", state: st })}`;
}
async function startGoogleLogin() {
  try {
    const r = await firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider());
    setAuthUser({ id: "g_" + r.user.uid, name: r.user.displayName || "Google User", avatarUrl: r.user.photoURL, roleTier: 0, provider: "google" }, true);
  } catch (e) { toast("ล็อกอินไม่สำเร็จ: " + e.message); }
}
async function startFacebookLogin() {
  try {
    const r = await firebase.auth().signInWithPopup(new firebase.auth.FacebookAuthProvider());
    setAuthUser({ id: "fb_" + r.user.uid, name: r.user.displayName || "FB User", avatarUrl: r.user.photoURL, roleTier: 0, provider: "facebook" }, true);
  } catch (e) { toast("ล็อกอินไม่สำเร็จ: " + e.message); }
}
function bgtLogout() {
  localStorage.removeItem("bgt_discord_token_v1");
  firebase.auth?.().signOut().catch(() => {});
  currentUser = null;
  document.getElementById("navLoginBtn").style.display = "inline-block";
  document.getElementById("navUserBox").style.display = "none";
  window.onAuthUpdated?.(null);
  toast("ออกจากระบบเรียบร้อย");
}

async function fetchDiscordUser(token) {
  const res = await fetch("https://discord.com/api/v10/users/@me", { headers: { Authorization: "Bearer " + token } });
  if (!res.ok) throw new Error("Token expired");
  const u = await res.json(), uid = String(u.id);
  let roleTier = 0, isAdmin = false, nick = null;
  try {
    const mr = await fetch(`https://discord.com/api/v10/users/@me/guilds/${DISCORD_GUILD_ID}/member`, { headers: { Authorization: "Bearer " + token } });
    if (mr.ok) {
      const m = await mr.json(), roles = m.roles || [];
      nick = m.nick; isAdmin = roles.includes(VOTE_ADMIN_ROLE_ID);
      for (const r of ROLE_TIERS) if (roles.includes(r.id)) { roleTier = r.tier; break; }
    }
  } catch (e) {}
  const av = u.avatar ? `https://cdn.discordapp.com/avatars/${uid}/${u.avatar}.png?size=128` : "https://cdn.discordapp.com/embed/avatars/0.png";
  return { id: uid, name: nick || u.global_name || u.username, avatarUrl: av, roleTier, isVoteAdmin: isAdmin, provider: "discord" };
}

function setAuthUser(profile, redirectHome = false) {
  const u = usersCache[profile.id] || {};
  profile.displayName = u.customName || profile.name;
  profile.displayAvatar = u.customAvatar || profile.avatarUrl || "https://cdn.discordapp.com/embed/avatars/0.png";
  profile.roleTier = getTier(profile.roleTier, u.donateAmount);
  currentUser = profile;

  if (db) {
    db.ref("users/" + profile.id).update({ name: profile.name, avatarUrl: profile.avatarUrl, provider: profile.provider, roleTier: profile.roleTier, lastSeen: firebase.database.ServerValue.TIMESTAMP });
  }
  document.getElementById("navLoginBtn").style.display = "none";
  document.getElementById("navUserBox").style.display = "flex";
  document.getElementById("navAv").src = profile.displayAvatar;
  document.getElementById("navNm").textContent = profile.displayName;
  document.getElementById("navPts").textContent = "💠 " + fmtShort(u.pawPoints || 0);
  window.onAuthUpdated?.(profile);
  if (redirectHome && getPage() === "login") location.href = "index.html";
}

function openEditProfile() {
  if (!currentUser) return (location.href = "login.html");
  const u = usersCache[currentUser.id] || {};
  document.getElementById("epName").value = u.customName || currentUser.name;
  document.getElementById("epBio").value = u.bio || "";
  document.getElementById("editModal").style.display = "flex";
}
function saveProfile() {
  if (!db || !currentUser) return;
  const customName = document.getElementById("epName").value.trim().slice(0, 32) || null;
  const bio = document.getElementById("epBio").value.trim().slice(0, 120) || null;
  db.ref("users/" + currentUser.id).update({ customName, bio }).then(() => {
    document.getElementById("editModal").style.display = "none";
    toast("💾 บันทึกโปรไฟล์แล้ว!");
  });
}
function claimCheckin() {
  if (!currentUser) return (location.href = "login.html");
  const u = usersCache[currentUser.id] || {}, today = todayTH();
  if (u.lastCheckinDate === today) return toast("✅ วันนี้เช็กอินแล้วครับ!");
  const up = {};
  up[`users/${currentUser.id}/lastCheckinDate`] = today;
  up[`users/${currentUser.id}/pawPoints`] = firebase.database.ServerValue.increment(200);
  up[`users/${currentUser.id}/heartsClicked`] = firebase.database.ServerValue.increment(50);
  up["bgt_hearts"] = firebase.database.ServerValue.increment(50);
  db.ref().update(up).then(() => { blip(1040); toast("🎉 เช็กอินสำเร็จ รับ +200 💠 และ +50 ❤️!"); });
}

function startSnow() {
  const c = document.getElementById("snowCanvas");
  if (!c) return;
  const ctx = c.getContext("2d"), res = () => { c.width = innerWidth; c.height = innerHeight; };
  res(); addEventListener("resize", res);
  const f = Array.from({ length: innerWidth < 768 ? 22 : 55 }, () => ({ x: Math.random() * c.width, y: Math.random() * c.height, r: Math.random() * 2.5 + 1, v: Math.random() + 0.4 }));
  (function loop() {
    if (!document.hidden && fxOn) {
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      for (const p of f) { p.y += p.v; if (p.y > c.height) { p.y = -5; p.x = Math.random() * c.width; } ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill(); }
    }
    requestAnimationFrame(loop);
  })();
}

window.addEventListener("DOMContentLoaded", async () => {
  buildShell();
  startSnow();
  if (typeof firebase !== "undefined") {
    if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
    db = firebase.database();
    db.ref("users").on("value", s => {
      usersCache = s.val() || {};
      if (currentUser) setAuthUser(currentUser);
      window.onUsersUpdated?.(usersCache);
    });
    db.ref("itch_stats").on("value", s => { itchCache = s.val(); window.onItchUpdated?.(itchCache); });
  }

  // รับ Discord OAuth Token (เด้งกลับมายัง index.html)
  if (location.hash.includes("access_token=")) {
    const p = new URLSearchParams(location.hash.slice(1));
    history.replaceState(null, "", location.pathname);
    const tk = p.get("access_token"), exp = parseInt(p.get("expires_in") || "604800", 10);
    if (tk) {
      localStorage.setItem("bgt_discord_token_v1", JSON.stringify({ token: tk, expiresAt: Date.now() + exp * 1000 }));
      try {
        setAuthUser(await fetchDiscordUser(tk));
        const ret = sessionStorage.getItem("bgt_ret"); sessionStorage.removeItem("bgt_ret");
        if (ret && !ret.includes("index.html") && !ret.endsWith("/BGT/")) return (location.href = ret);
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
        if (u && !currentUser) setAuthUser({ id: (u.providerData?.[0]?.providerId === "facebook.com" ? "fb_" : "g_") + u.uid, name: u.displayName || "User", avatarUrl: u.photoURL, roleTier: 0, provider: "social" });
      });
    }
  }
  if (localStorage.getItem("bgt_horror_cursed_v4") === "1" && getPage() !== "eval") return (location.href = "eval.html");
  window.onBgtReady?.();
});
