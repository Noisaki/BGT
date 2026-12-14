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
  { tier: 99, id: VOTE_ADMIN_ROLE_ID, name: "🌌👑 『 ผู้สร้างจักรวาล BGT 』 ✨" },
  { tier: 4, id: "1548678245992628315", name: "👑 『 ภาคีผู้พิทักษ์นิรันดร์ 』" },
  { tier: 3, id: "1418677630202286253", name: "💖 『 ผู้พิทักษ์หัวใจ 』" },
  { tier: 2, id: "1484865657467043941", name: "📜 『 ผู้ร่วมจารึก 』" },
  { tier: 1, id: "1388418421959561220", name: "🦴 『 ผู้สนับสนุนทั่วไป 』" },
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

const BGM_PLAYLIST = [{ name: "เพลงคริสต์มาส 🎄", src: "images/bgm1.mp3" }];
let db = null, currentUser = null, usersCache = {}, itchCache = null, audioCtx = null;
let darkMode = localStorage.getItem("bgt_dark_mode") !== "0";
let fxOn = localStorage.getItem("bgt_genki_fx") !== "0";
let genkiSfxOn = localStorage.getItem("bgt_genki_sfx") !== "0";
let soundOn = localStorage.getItem("bgt_sound_on") !== "0";
let musicVolume = parseFloat(localStorage.getItem("bgt_bgm_vol") || "0.45");
let userPausedMusic = localStorage.getItem("bgt_bgm_paused") === "1";
let isLoopOne = false, currentTrackIdx = 0, isHorrorTriggered = false;

const fmt = n => (Number(n) || 0).toLocaleString();
const fmtShort = n => { const v = Number(n) || 0; return v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : v >= 1e3 ? (v / 1e3).toFixed(1) + "K" : fmt(v); };
const esc = s => { const d = document.createElement("div"); d.textContent = String(s || ""); return d.innerHTML; };
const todayTH = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const getLv = h => Math.max(1, Math.floor(Math.pow((Number(h) || 0) / 10, 0.42)) + 1);
const getPage = () => (location.pathname.split("/").pop() || "index.html").replace(".html", "") || "index";

function toast(msg) {
  const el = document.getElementById("toastMsg");
  if (!el) return;
  el.textContent = msg; el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("show"), 3200);
}

// ---------- ระบบเสียง UI + เพลง BGM + Autoplay ----------
function initAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();
}
function playClickSound() {
  if (!soundOn) return;
  try {
    initAudio(); if (audioCtx.state !== "running") return;
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = isHorrorTriggered ? "sine" : "triangle";
    o.frequency.setValueAtTime(isHorrorTriggered ? 140 : 784, audioCtx.currentTime);
    o.frequency.exponentialRampToValueAtTime(isHorrorTriggered ? 80 : 1175, audioCtx.currentTime + 0.08);
    g.gain.setValueAtTime(0.08, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.09);
    o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.1);
  } catch (e) {}
}
const blip = f => {
  if (!soundOn) return;
  try {
    initAudio(); if (audioCtx.state !== "running") return;
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = "triangle"; o.frequency.setValueAtTime(f || 820, audioCtx.currentTime);
    g.gain.setValueAtTime(0.06, audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.07);
    o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.08);
  } catch (e) {}
};
function playCoinSound() { blip(987); setTimeout(() => blip(1318), 70); }
function playMilestoneFanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f), i * 70)); }

function loadBgmTrack() {
  const au = document.getElementById("bgmAudio");
  if (!au) return;
  const tr = BGM_PLAYLIST[currentTrackIdx] || BGM_PLAYLIST[0];
  if (au.dataset.src !== tr.src) { au.dataset.src = tr.src; au.src = tr.src; }
  au.volume = musicVolume;
  au.loop = isLoopOne || BGM_PLAYLIST.length === 1;
}
function startChristmasMusic() {
  if (isHorrorTriggered || getPage() === "login" || userPausedMusic || musicVolume <= 0) return;
  const au = document.getElementById("bgmAudio");
  if (!au) return;
  loadBgmTrack();
  au.play().then(() => {
    const ic = document.getElementById("musicStateIcon"), tx = document.getElementById("musicStateText");
    if (ic) ic.textContent = "⏸️";
    if (tx) tx.textContent = BGM_PLAYLIST[currentTrackIdx].name;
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
  if (au && !au.paused) { userPausedMusic = true; localStorage.setItem("bgt_bgm_paused", "1"); stopChristmasMusic(); }
  else { userPausedMusic = false; localStorage.setItem("bgt_bgm_paused", "0"); startChristmasMusic(); }
}
function toggleBgmLoop() {
  playClickSound(); isLoopOne = !isLoopOne; loadBgmTrack();
  const b = document.getElementById("loopSongBtn");
  if (b) { b.textContent = isLoopOne ? "🔂" : "🔁"; b.style.opacity = isLoopOne ? "1" : "0.6"; }
}
function changeMusicVolume(val) {
  musicVolume = Math.max(0, Math.min(1, Number(val) / 100));
  localStorage.setItem("bgt_bgm_vol", String(musicVolume));
  const pct = document.getElementById("volumePercentText");
  if (pct) pct.textContent = val + "%";
  const au = document.getElementById("bgmAudio");
  if (au) au.volume = musicVolume;
  if (!userPausedMusic && musicVolume > 0 && au && au.paused) startChristmasMusic();
}
function toggleSound() {
  soundOn = !soundOn; localStorage.setItem("bgt_sound_on", soundOn ? "1" : "0");
  document.getElementById("soundIcon").textContent = soundOn ? "🔔" : "🔕";
  document.getElementById("soundLabel").textContent = soundOn ? "เสียงปุ่ม: เปิด" : "เสียงปุ่ม: ปิด";
  if (soundOn) playClickSound();
}
function toggleGenkiFx() {
  playClickSound(); fxOn = !fxOn; localStorage.setItem("bgt_genki_fx", fxOn ? "1" : "0");
  document.body.classList.toggle("bgt-no-fx", !fxOn);
  const el = document.getElementById("genkiFxLabel"); if (el) el.textContent = fxOn ? "เอฟเฟกต์: เปิด" : "เอฟเฟกต์: ปิด";
}
function toggleGenkiSfx() {
  playClickSound(); genkiSfxOn = !genkiSfxOn; localStorage.setItem("bgt_genki_sfx", genkiSfxOn ? "1" : "0");
  const el = document.getElementById("genkiSfxLabel"); if (el) el.textContent = genkiSfxOn ? "เสียงพลัง: เปิด" : "เสียงพลัง: ปิด";
}
function toggleTheme() {
  playClickSound(); darkMode = !darkMode; localStorage.setItem("bgt_dark_mode", darkMode ? "1" : "0");
  document.body.classList.toggle("bgt-dark-mode", darkMode);
  const b = document.getElementById("themeBtnIcon"); if (b) b.textContent = darkMode ? "🌙" : "☀️";
}

// เล่นเพลงทันทีที่แตะหน้าจอครั้งแรก & หยุดเมื่อพับจอ
document.addEventListener("pointerdown", () => { try { initAudio(); } catch (e) {} startChristmasMusic(); }, { once: true, passive: true });
document.addEventListener("visibilitychange", () => {
  const au = document.getElementById("bgmAudio");
  if (document.hidden) { if (au && !au.paused) au.pause(); }
  else if (!userPausedMusic && !isHorrorTriggered) startChristmasMusic();
});

// ---------- Genkidama Energy Ball ----------
let genkiCharge = 0, genkiLast = 0, genkiRunning = false, genkiParts = [];
function getGenkiStageData(norm) {
  if (norm >= 0.95) return { mult: 2.0, r: 168, g: 85, b: 247, label: "MAX x2.0" };
  if (norm >= 0.78) return { mult: 1.8, r: 239, g: 68, b: 68, label: "x1.8" };
  if (norm >= 0.58) return { mult: 1.6, r: 245, g: 158, b: 11, label: "x1.6" };
  if (norm >= 0.38) return { mult: 1.4, r: 16, g: 185, b: 129, label: "x1.4" };
  if (norm >= 0.18) return { mult: 1.2, r: 37, g: 99, b: 235, label: "x1.2" };
  return { mult: 1.0, r: 56, g: 189, b: 248, label: "x1.0" };
}
function feedGenkidama(cx, cy) {
  if (isHorrorTriggered || !fxOn) return;
  genkiLast = Date.now();
  genkiCharge = Math.min(300, genkiCharge + 4);
  const pal = getGenkiStageData(genkiCharge / 300);
  const c = document.getElementById("genkidamaCanvas");
  if (!c) return;
  for (let i = 0; i < 3; i++) {
    genkiParts.push({ x: cx || Math.random() * c.width, y: cy || Math.random() * c.height, r: Math.random() * 3 + 1.5, c: pal });
  }
  if (!genkiRunning) { genkiRunning = true; requestAnimationFrame(animGenki); }
}
function animGenki() {
  const c = document.getElementById("genkidamaCanvas");
  if (!c) { genkiRunning = false; return; }
  c.width = innerWidth; c.height = innerHeight;
  const ctx = c.getContext("2d"), w = c.width, h = c.height, tx = w * 0.5, ty = h * 0.25;
  if (Date.now() - genkiLast > 350) genkiCharge = Math.max(0, genkiCharge - 3);
  ctx.clearRect(0, 0, w, h);
  for (let i = genkiParts.length - 1; i >= 0; i--) {
    const p = genkiParts[i], dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
    if (d < 16) { genkiParts.splice(i, 1); continue; }
    p.x += dx * 0.12; p.y += dy * 0.12;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fillStyle = `rgb(${p.c.r},${p.c.g},${p.c.b})`; ctx.fill();
  }
  if (genkiCharge > 5) {
    const norm = genkiCharge / 300, pal = getGenkiStageData(norm), rad = 16 + norm * 85;
    const gr = ctx.createRadialGradient(tx, ty, 2, tx, ty, rad * 1.4);
    gr.addColorStop(0, "#fff"); gr.addColorStop(0.5, `rgba(${pal.r},${pal.g},${pal.b},0.75)`); gr.addColorStop(1, "rgba(0,0,0,0)");
    ctx.beginPath(); ctx.arc(tx, ty, rad * 1.4, 0, 6.28); ctx.fillStyle = gr; ctx.fill();
    ctx.font = "800 16px Kanit, sans-serif"; ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.fillText("⚡ " + pal.label, tx, ty);
  }
  if (genkiCharge > 0 || genkiParts.length > 0) requestAnimationFrame(animGenki);
  else genkiRunning = false;
}

// ---------- ยศและเลเวล ----------
function getTier(baseTier, donateAmt) {
  if (Number(baseTier) === 99) return 99;
  const d = Number(donateAmt) || 0;
  const dt = d >= 1000 ? 4 : d >= 500 ? 3 : d >= 300 ? 2 : d > 0 ? 1 : 0;
  return Math.max(Number(baseTier) || 0, dt);
}
const roleMeta = t => ROLE_TIERS.find(r => r.tier === t) || ROLE_TIERS[ROLE_TIERS.length - 1];

// ---------- Build Shell (Navbar + Controls + Orbs + Snow + Genki + PROTO-AI + Footer) ----------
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

  const bg = document.createElement("div"); bg.className = "bg-effects";
  bg.innerHTML = `<div class="orb orb-1"></div><div class="orb orb-2"></div><div class="orb orb-3"></div>`;
  document.body.prepend(bg);
  const sc = document.createElement("canvas"); sc.id = "snowCanvas"; document.body.prepend(sc);
  const gc = document.createElement("canvas"); gc.id = "genkidamaCanvas"; document.body.prepend(gc);
  const au = document.createElement("audio"); au.id = "bgmAudio"; au.src = "images/bgm1.mp3"; au.preload = "auto"; document.body.prepend(au);

  const nav = document.createElement("nav");
  nav.className = "top-navbar";
  nav.innerHTML = `
    <div class="nav-left">
      <a href="index.html"><img src="images/logo.png" class="nav-logo" onerror="this.src='logo.png'"></a>
      <div class="nav-links">${links.map(([k, h, t]) => `<a href="${h}" class="nav-tab ${page === k ? "active" : ""}">${t}</a>`).join("")}</div>
    </div>
    <div class="nav-right">
      <button type="button" class="nav-btn nav-mini" id="themeBtnIcon" onclick="toggleTheme()" title="สลับโหมดมืด/สว่าง">${darkMode ? "🌙" : "☀️"}</button>
      <a href="login.html" class="nav-btn" id="navLoginBtn">🔐 ล็อกอิน</a>
      <div id="navUserBox" style="display:none; align-items:center; gap:6px;">
        <span class="pill" id="navPts">💠 0</span>
        <button type="button" class="nav-user-pill" onclick="toggleMenu(event)"><img id="navAv" src="" referrerpolicy="no-referrer"><span id="navNm">-</span> ▾</button>
        <div class="nav-dropdown" id="navDrop">
          <button type="button" class="nd-item" onclick="claimCheckin()">📅 เช็กอินรายวัน <span class="pill">+200 💠</span></button>
          <button type="button" class="nd-item" onclick="openEditProfile()">✏️ แต่งโปรไฟล์</button>
          <button type="button" class="nd-item" onclick="toggleTheme()">🌗 สลับธีม (มืด/สว่าง)</button>
          <button type="button" class="nd-item" style="color:#fca5a5;" onclick="bgtLogout()">🚪 ออกจากระบบ</button>
        </div>
      </div>
    </div>
  `;
  document.body.prepend(nav);

  // แถบควบคุมเพลง + เสียง + เอฟเฟกต์ (นำกลับมาครบเหมือนเดิม!)
  if (page !== "login") {
    const fc = document.createElement("div");
    fc.className = "floating-controls";
    fc.innerHTML = `
      <div class="music-player-pill">
        <button type="button" class="music-toggle-btn" onclick="toggleChristmasMusic()">
          <span id="musicStateIcon">▶️</span> <span id="musicStateText">เพลงคริสต์มาส 🎄</span>
        </button>
        <button type="button" class="music-toggle-btn" id="loopSongBtn" onclick="toggleBgmLoop()" style="opacity:0.6;">🔁</button>
        <span>🔊</span>
        <input type="range" class="volume-slider" min="0" max="100" value="${Math.round(musicVolume * 100)}" oninput="changeMusicVolume(this.value)">
        <span id="volumePercentText" style="font-size:0.74rem; color:#fde68a;">${Math.round(musicVolume * 100)}%</span>
      </div>
      <button type="button" class="pill-control-btn" onclick="toggleSound()"><span id="soundIcon">${soundOn ? "🔔" : "🔕"}</span> <span id="soundLabel">${soundOn ? "เสียงปุ่ม: เปิด" : "เสียงปุ่ม: ปิด"}</span></button>
      <button type="button" class="pill-control-btn" onclick="toggleGenkiFx()"><span>🌌</span> <span id="genkiFxLabel">${fxOn ? "เอฟเฟกต์: เปิด" : "เอฟเฟกต์: ปิด"}</span></button>
      <button type="button" class="pill-control-btn" onclick="toggleGenkiSfx()"><span>⚡</span> <span id="genkiSfxLabel">${genkiSfxOn ? "เสียงพลัง: เปิด" : "เสียงพลัง: ปิด"}</span></button>
    `;
    document.body.prepend(fc);
  }

  const startMin = sessionStorage.getItem("bgt_proto_min") ?? (innerWidth <= 768 ? "1" : "0");
  const extra = document.createElement("div");
  extra.innerHTML = `
    <div class="toast-msg" id="toastMsg"></div>
    <div class="modal-overlay" id="editModal" onclick="if(event.target===this)this.style.display='none';">
      <div class="modal-box">
        <h3 style="margin:0 0 12px; color:#fde047; font-family:'Kanit',sans-serif;">✏️ แต่งโปรไฟล์ของคุณ</h3>
        <div style="display:flex; align-items:center; gap:12px; margin-bottom:12px;">
          <img id="epPreviewAv" src="" style="width:58px; height:58px; border-radius:50%; object-fit:cover; border:2px solid #38bdf8;">
          <div style="flex:1;"><label style="font-size:0.78rem; color:#94a3b8;">เปลี่ยนรูปโปรไฟล์</label><input type="file" id="epFile" accept="image/*" style="font-size:0.78rem; width:100%;" onchange="previewEpAvatar(this)"></div>
        </div>
        <input id="epName" class="input" maxlength="32" placeholder="ชื่อที่แสดง">
        <input id="epBio" class="input" maxlength="120" placeholder="คำแนะนำตัวสั้นๆ">
        <div style="display:flex; gap:8px; justify-content:flex-end;">
          <button type="button" class="btn btn-dark" onclick="document.getElementById('editModal').style.display='none';">ยกเลิก</button>
          <button type="button" class="btn btn-green" onclick="saveProfile()">💾 บันทึก</button>
        </div>
      </div>
    </div>
    <div class="proto-box ${startMin === "1" ? "min" : ""}" id="protoBox">
      <div class="proto-card">
        <span class="proto-tag">PROTO-AI</span>
        <button type="button" class="proto-min-btn" onclick="setProtoMin(true)">−</button>
        <div class="proto-stage" onclick="pokeProto()"><img id="protoImg" src="images/proto_idle.png" onerror="this.src='images/mascot.png'"></div>
        <div class="proto-bubble" onclick="playClickSound();nextProtoLine()"><span id="protoTxt">ระบบพร้อมทำงานแล้วครับ! 🤖💙</span></div>
      </div>
      <button type="button" class="proto-fab" onclick="setProtoMin(false)"><img src="images/proto_idle.png" onerror="this.src='images/mascot.png'"></button>
    </div>
  `;
  document.body.appendChild(extra);

  const c = document.querySelector(".container");
  if (c && page !== "login") {
    const f = document.createElement("footer");
    f.className = "bgt-footer";
    f.innerHTML = `<div>© 2026 Ben the Game Translator • เล่นฟรี 100% 🐾</div><div><a href="index.html">หน้าหลัก</a><a href="games.html">เกม & ขอเกม</a><a href="events.html">กิจกรรม & กาชา</a><a href="rank.html">อันดับ</a><a href="eval.html">ประเมินเกม</a><a href="support.html">สนับสนุน</a></div>`;
    c.appendChild(f);
  }
}

function toggleMenu(e) { e.stopPropagation(); playClickSound(); document.getElementById("navDrop")?.classList.toggle("open"); }
document.addEventListener("click", e => { if (!e.target.closest("#navUserBox")) document.getElementById("navDrop")?.classList.remove("open"); });

// ---------- 🤖 PROTO-AI ----------
const PROTO_SPRITES = { idle: "images/proto_idle.png", blink: "images/proto_blink.png", talk: "images/proto_talk.png", blush: "images/proto_blush.png" };
const _pReady = { idle: false, blink: false, talk: false, blush: false };
Object.keys(PROTO_SPRITES).forEach(k => { const i = new Image(); i.onload = () => (_pReady[k] = true); i.src = PROTO_SPRITES[k]; });
const PROTO_SCRIPTS = {
  index: ["ยินดีต้อนรับสู่ BGT ครับ! กดปุ่มการ์ดเพื่อวาร์ปไปหน้าเกม กิจกรรม หรือกาชาได้เลย~ 🤖💙", "อย่าลืมกดเช็กอินรับ +200 💠 ฟรีทุกวันด้วยนะ!"],
  games: ["หน้านี้รวมเกมแปลไทยฟรีบน itch.io และกระดานขอเกมครับ! 🎮✨", "อยากให้แปลเกมไหน กดปุ่ม '+ ขอเกมใหม่' แล้วใช้ผลึกดันอันดับได้เลย!"],
  events: ["มาส่งหัวใจ ชาร์จพลังบอลเก็งกิ และหมุนตู้กาชาปองลุ้น 100,000 💠 กันครับ! 🔮"],
  rank: ["ยินดีต้อนรับสู่ทำเนียบอันดับ Real-time ครับ 🏆✨"],
  eval: ["เล่นเกมจบแล้วมาให้คะแนนและแจ้งคำผิดได้ที่หน้านี้เลยครับ 📝", "กระซิบ... อย่ากด 1 ดาวทุกข้อโดยไม่บอกเหตุผลล่ะ เดี๋ยวมีเรื่องหลอนๆ เกิดขึ้นนะ 👀"],
  support: ["ทุกเกมเปิดให้เล่นฟรี 100% ครับ หากอยากสนับสนุน แนบสลิปหน้าเว็บได้เลย ☕"]
};
let _pIdx = 0, _pBusy = false, _pTypeT = null, _pTalkT = null, _pBlushT = null;
function setProtoSprite(m) {
  const img = document.getElementById("protoImg"); if (!img) return;
  const use = _pReady[m] ? m : (_pReady.idle ? "idle" : null);
  if (use && img.dataset.m !== use) { img.dataset.m = use; img.src = PROTO_SPRITES[use]; }
}
function setProtoMin(min) {
  playClickSound(); sessionStorage.setItem("bgt_proto_min", min ? "1" : "0");
  document.getElementById("protoBox")?.classList.toggle("min", !!min);
  if (!min) nextProtoLine();
}
function speakProto(text) {
  const box = document.getElementById("protoBox"), txt = document.getElementById("protoTxt");
  if (!box || !txt || box.classList.contains("min")) return;
  clearInterval(_pTypeT); clearInterval(_pTalkT); clearTimeout(_pBlushT);
  _pBusy = true; box.classList.remove("blushing"); box.classList.add("talking"); txt.textContent = "";
  let open = true; setProtoSprite("talk");
  _pTalkT = setInterval(() => { open = !open; setProtoSprite(open ? "talk" : "blink"); }, 130);
  const chars = Array.from(text); let i = 0;
  _pTypeT = setInterval(() => {
    if (i < chars.length) { const ch = chars[i++]; txt.textContent += ch; if (ch.trim() && i % 3 === 1) blip(540 + (i % 4) * 90); }
    else { clearInterval(_pTypeT); clearInterval(_pTalkT); _pBusy = false; box.classList.remove("talking"); setProtoSprite("idle"); }
  }, 36);
}
function nextProtoLine() { const l = PROTO_SCRIPTS[getPage()] || PROTO_SCRIPTS.index; speakProto(l[_pIdx++ % l.length]); }
function pokeProto() {
  blip(980); const box = document.getElementById("protoBox"), txt = document.getElementById("protoTxt");
  if (!box || !txt) return;
  clearInterval(_pTypeT); clearInterval(_pTalkT); clearTimeout(_pBlushT);
  _pBusy = true; box.classList.remove("talking"); box.classList.add("blushing"); setProtoSprite("blush");
  txt.textContent = "บี๊บ—! จิ้มทำไมครับ เขินนะ เซ็นเซอร์ร้อนหมดแล้ว >///< 💙";
  _pBlushT = setTimeout(() => { _pBusy = false; box.classList.remove("blushing"); setProtoSprite("idle"); }, 2400);
}
function initProtoLoop() {
  if (getPage() === "login") { const b = document.getElementById("protoBox"); if (b) b.style.display = "none"; return; }
  setTimeout(nextProtoLine, 350);
  setInterval(() => { if (!_pBusy && !document.getElementById("protoBox")?.classList.contains("min")) nextProtoLine(); }, 10000);
  setInterval(() => { if (!_pBusy && !document.getElementById("protoBox")?.classList.contains("min")) { setProtoSprite("blink"); setTimeout(() => { if (!_pBusy) setProtoSprite("idle"); }, 170); } }, 3800);
}

// ---------- Auth & Profile ----------
function startDiscordLogin() {
  const cur = getPage(); sessionStorage.setItem("bgt_ret", cur !== "login" ? location.href : "index.html");
  location.href = `https://discord.com/oauth2/authorize?${new URLSearchParams({ client_id: DISCORD_CLIENT_ID, redirect_uri: DISCORD_REDIRECT_URI, response_type: "token", scope: "identify guilds.members.read", state: Math.random().toString(36).slice(2) })}`;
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
  localStorage.removeItem("bgt_discord_token_v1"); firebase.auth?.().signOut().catch(() => {});
  currentUser = null; document.getElementById("navLoginBtn").style.display = "inline-block";
  document.getElementById("navUserBox").style.display = "none"; window.onAuthUpdated?.(null); toast("ออกจากระบบเรียบร้อย");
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
  db?.ref("users/" + profile.id).update({ name: profile.name, avatarUrl: profile.avatarUrl, provider: profile.provider, roleTier: profile.roleTier, lastSeen: firebase.database.ServerValue.TIMESTAMP });
  document.getElementById("navLoginBtn").style.display = "none";
  document.getElementById("navUserBox").style.display = "flex";
  document.getElementById("navAv").src = profile.displayAvatar;
  document.getElementById("navNm").textContent = profile.displayName;
  document.getElementById("navPts").textContent = "💠 " + fmtShort(u.pawPoints || 0);
  window.onAuthUpdated?.(profile);
  if (redirectHome && getPage() === "login") location.href = "index.html";
}
let _draftAv = null;
function openEditProfile() {
  if (!currentUser) return (location.href = "login.html");
  const u = usersCache[currentUser.id] || {}; _draftAv = u.customAvatar || null;
  document.getElementById("epPreviewAv").src = currentUser.displayAvatar;
  document.getElementById("epName").value = u.customName || currentUser.name;
  document.getElementById("epBio").value = u.bio || "";
  document.getElementById("editModal").style.display = "flex";
}
function previewEpAvatar(inp) {
  const f = inp.files?.[0]; if (!f) return;
  const r = new FileReader(); r.onload = ev => {
    const img = new Image(); img.onload = () => {
      const c = document.createElement("canvas"); c.width = 128; c.height = 128;
      const sc = Math.max(128 / img.width, 128 / img.height);
      c.getContext("2d").drawImage(img, (128 - img.width * sc) / 2, (128 - img.height * sc) / 2, img.width * sc, img.height * sc);
      _draftAv = c.toDataURL("image/jpeg", 0.78); document.getElementById("epPreviewAv").src = _draftAv;
    }; img.src = ev.target.result;
  }; r.readAsDataURL(f);
}
function saveProfile() {
  if (!db || !currentUser) return;
  const customName = document.getElementById("epName").value.trim().slice(0, 32) || null;
  const bio = document.getElementById("epBio").value.trim().slice(0, 120) || null;
  const up = { customName, bio }; if (_draftAv !== null) up.customAvatar = _draftAv || null;
  db.ref("users/" + currentUser.id).update(up).then(() => { document.getElementById("editModal").style.display = "none"; toast("💾 บันทึกโปรไฟล์แล้ว!"); });
}
function claimCheckin() {
  if (!currentUser) return (location.href = "login.html");
  const u = usersCache[currentUser.id] || {}, today = todayTH();
  if (u.lastCheckinDate === today) return toast("✅ วันนี้เช็กอินแล้วครับ!");
  db.ref().update({ [`users/${currentUser.id}/lastCheckinDate`]: today, [`users/${currentUser.id}/pawPoints`]: firebase.database.ServerValue.increment(200), [`users/${currentUser.id}/heartsClicked`]: firebase.database.ServerValue.increment(50), bgt_hearts: firebase.database.ServerValue.increment(50) })
    .then(() => { playMilestoneFanfare(); toast("🎉 เช็กอินสำเร็จ รับ +200 💠 และ +50 ❤️!"); });
}

// ---------- พื้นหลังหิมะ / หยดเลือด + เมาส์ผลักหิมะ ----------
function startSnow() {
  const c = document.getElementById("snowCanvas"); if (!c) return;
  const ctx = c.getContext("2d"), res = () => { c.width = innerWidth; c.height = innerHeight; };
  res(); addEventListener("resize", res);
  const mouse = { x: null, y: null };
  addEventListener("mousemove", e => { mouse.x = e.clientX; mouse.y = e.clientY; });
  const flakes = Array.from({ length: innerWidth < 768 ? 28 : 75 }, () => ({
    x: Math.random() * c.width, y: Math.random() * c.height,
    r: Math.random() * 3.2 + 1.3, v: Math.random() * 1.1 + 0.4,
    ang: Math.random() * 6.28, gold: Math.random() < 0.24
  }));
  (function loop() {
    if (!document.hidden && fxOn) {
      ctx.clearRect(0, 0, c.width, c.height);
      for (const f of flakes) {
        f.ang += 0.015;
        f.y += isHorrorTriggered ? f.v * 2.5 : f.v;
        f.x += isHorrorTriggered ? Math.sin(f.ang) * 0.15 : Math.sin(f.ang) * 0.45;
        if (!isHorrorTriggered && mouse.x !== null) {
          const dx = f.x - mouse.x, dy = f.y - mouse.y, d = Math.hypot(dx, dy);
          if (d < 105 && d > 0) f.x += (dx / d) * 1.2;
        }
        if (f.y > c.height + 12) { f.y = -10; f.x = Math.random() * c.width; }
        ctx.beginPath();
        if (isHorrorTriggered) {
          ctx.ellipse(f.x, f.y, f.r * 0.85, f.r * 2.2, 0, 0, 6.28);
          ctx.fillStyle = "rgba(220,20,20,0.88)";
        } else {
          ctx.arc(f.x, f.y, f.r, 0, 6.28);
          ctx.fillStyle = f.gold ? "rgba(253,224,71,0.9)" : "rgba(255,255,255,0.85)";
        }
        ctx.fill();
      }
    }
    requestAnimationFrame(loop);
  })();
}

window.addEventListener("DOMContentLoaded", async () => {
  buildShell(); startSnow(); initProtoLoop();
  if (typeof firebase !== "undefined") {
    if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
    db = firebase.database();
    db.ref("users").on("value", s => { usersCache = s.val() || {}; if (currentUser) setAuthUser(currentUser); window.onUsersUpdated?.(usersCache); });
    db.ref("itch_stats").on("value", s => { itchCache = s.val(); window.onItchUpdated?.(itchCache); });
  }
  if (location.hash.includes("access_token=")) {
    const p = new URLSearchParams(location.hash.slice(1)); history.replaceState(null, "", location.pathname);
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
    if (raw) { try { const obj = JSON.parse(raw); if (obj && Date.now() < obj.expiresAt) setAuthUser(await fetchDiscordUser(obj.token)); } catch (e) {} }
    else firebase.auth?.().onAuthStateChanged(u => {
      if (u && !currentUser) setAuthUser({ id: (u.providerData?.[0]?.providerId === "facebook.com" ? "fb_" : "g_") + u.uid, name: u.displayName || "User", avatarUrl: u.photoURL, roleTier: 0, provider: "social" });
    });
  }
  const cursed = localStorage.getItem("bgt_horror_cursed_v4") === "1" || ["1", "2"].includes(localStorage.getItem("bgt_ck_active_phase_v1"));
  if (cursed && getPage() !== "eval") return (location.href = "eval.html");
  window.onBgtReady?.();
});
