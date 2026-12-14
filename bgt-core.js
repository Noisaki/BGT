/* =========================================================
   BGT Core Module: Auth, Roles, Firebase Sync (bgt-core.js)
   ========================================================= */
(function (global) {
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
  const DISCORD_SCOPE = "identify guilds.members.read";
  const DISCORD_GUILD_ID = "561512623116386304";
  const DISCORD_API = "https://discord.com/api/v10";
  const VOTE_ADMIN_ROLE_ID = "1388417035842748506";

  const DISCORD_TOKEN_KEY = "bgt_discord_token_v1";
  const DISCORD_STATE_KEY = "bgt_discord_oauth_state";
  const DISCORD_MEMBER_CACHE_KEY = "bgt_discord_member_cache_v1";
  const RETURN_PAGE_KEY = "bgt_oauth_return_page";

  // ยศหลักทั้งหมดที่เชื่อมกับ Discord & ยอดโดเนทเดิม
  const ROLE_TIERS = [
    { tier: 99, id: VOTE_ADMIN_ROLE_ID,    name: "🌌👑 『 ผู้สร้างจักรวาล BGT 』 ✨", short: "ผู้สร้างจักรวาล BGT (Admin)" },
    { tier: 4,  id: "1548678245992628315", name: "👑 『 ภาคีผู้พิทักษ์นิรันดร์ 』",   short: "ภาคีผู้พิทักษ์นิรันดร์" },
    { tier: 3,  id: "1418677630202286253", name: "💖 『 ผู้พิทักษ์หัวใจ 』",          short: "ผู้พิทักษ์หัวใจ" },
    { tier: 2,  id: "1484865657467043941", name: "📜 『 ผู้ร่วมจารึก 』",             short: "ผู้ร่วมจารึก" },
    { tier: 1,  id: "1388418421959561220", name: "🦴 『 ผู้สนับสนุนทั่วไป 』",       short: "ผู้สนับสนุนทั่วไป" },
    { tier: -1, id: "1388418227524079841", name: "『🦊』สมาชิก",                   short: "สมาชิก" },
    { tier: 0,  id: "",                    name: "✨ สมาชิกชุมชน BGT",               short: "สมาชิกชุมชน BGT" }
  ];

  const AVATAR_DECORATIONS = [
    { id: "none", name: "ไม่ใส่กรอบ", req: "เริ่มต้น", svg: "" },
    { id: "fox_ears", name: "🦊 หูจิ้งจอก BGT", req: "เช็กอิน 1 วัน",
      svg: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="#fb923c" stroke-width="3.2"/><polygon points="15,35 20,6 39,23" fill="#fb923c" stroke="#9a3412" stroke-width="2"/><polygon points="85,35 80,6 61,23" fill="#fb923c" stroke="#9a3412" stroke-width="2"/></svg>` },
    { id: "sakura", name: "🌸 ซากุระ", req: "เช็กอิน 3 วัน",
      svg: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="#f472b6" stroke-width="3"/><circle cx="20" cy="20" r="4" fill="#fbcfe8"/><circle cx="80" cy="80" r="4" fill="#fbcfe8"/></svg>` },
    { id: "cyber", name: "⚡ ไซเบอร์นีออน", req: "เช็กอิน 7 วัน",
      svg: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="#38bdf8" stroke-width="3"/><circle cx="50" cy="50" r="46" fill="none" stroke="#a855f7" stroke-width="2" stroke-dasharray="18 8"/></svg>` },
    { id: "celestial", name: "👑 มงกุฎ VIP", req: "ผู้สนับสนุน VIP",
      svg: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="#fbbf24" stroke-width="3.8"/><polygon points="32,16 38,3 45,11 50,1 55,11 62,3 68,16" fill="#fde047" stroke="#92400e" stroke-width="1.4"/></svg>` },
    { id: "admin_cosmic", name: "🌌 จักรพรรดิ BGT", req: "เฉพาะ Admin",
      svg: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" fill="none" stroke="#a855f7" stroke-width="4"/><circle cx="50" cy="50" r="46.5" fill="none" stroke="#fde047" stroke-width="2" stroke-dasharray="14 6"/><polygon points="30,15 37,2 44,11 50,0 56,11 63,2 70,15" fill="#38bdf8" stroke="#fde047" stroke-width="1.5"/></svg>` }
  ];

  const BGT = {
    db: null,
    currentUser: null,
    usersCache: {},
    soundEnabled: true,
    audioCtx: null,
    ROLE_TIERS,
    AVATAR_DECORATIONS,
    VOTE_ADMIN_ROLE_ID,
    _onUserChangeCbs: [],
    _onUsersCacheCbs: [],

    onUserChange(fn) { this._onUserChangeCbs.push(fn); },
    onUsersCache(fn) { this._onUsersCacheCbs.push(fn); },

    escapeHtml(str) {
      const div = document.createElement("div");
      div.textContent = String(str == null ? "" : str);
      return div.innerHTML;
    },

    formatNum(n) { return (Number(n) || 0).toLocaleString(); },

    formatCompact(n) {
      const num = Number(n) || 0;
      if (num < 1000) return num.toLocaleString();
      const units = [
        { v: 1e9, s: " พันล้าน" }, { v: 1e6, s: " ล้าน" },
        { v: 1e4, s: " หมื่น" },   { v: 1e3, s: " พัน" }
      ];
      for (const u of units) {
        if (num >= u.v) return (Math.floor((num / u.v) * 10) / 10) + u.s;
      }
      return num.toLocaleString();
    },

    getBangkokDateStr(offsetDays = 0) {
      const d = new Date(Date.now() + 7 * 3600 * 1000 + offsetDays * 86400 * 1000);
      return d.toISOString().slice(0, 10);
    },

    normalizeUrl(raw) {
      const u = String(raw || "").trim();
      if (!u) return "";
      if (u.startsWith("http://") || u.startsWith("https://")) return u;
      return u.includes(".") ? "https://" + u : "";
    },

    sanitizeTrustedGameUrl(raw) {
      const trimmed = String(raw || "").trim();
      if (!trimmed) return { ok: true, url: "", hostLabel: "" };
      let candidate = /^https?:\/\//i.test(trimmed) ? trimmed : "https://" + trimmed;
      try {
        const parsed = new URL(candidate);
        if ((parsed.protocol !== "https:" && parsed.protocol !== "http:") || parsed.username || parsed.password) {
          return { ok: false, url: "", hostLabel: "" };
        }
        const host = parsed.hostname.toLowerCase();
        const isItch  = host === "itch.io" || /^[a-z0-9-]+\.itch\.io$/.test(host);
        const isSteam = host === "store.steampowered.com" || host === "steamcommunity.com";
        const isVndb  = host === "vndb.org";
        const isBooth = host === "booth.pm" || /^[a-z0-9-]+\.booth\.pm$/.test(host);
        const isDlsite = host === "www.dlsite.com" || host === "dlsite.com";
        if (!isItch && !isSteam && !isVndb && !isBooth && !isDlsite) return { ok: false, url: "", hostLabel: "" };
        parsed.protocol = "https:";
        return {
          ok: true, url: parsed.href,
          hostLabel: isItch ? "itch.io" : isSteam ? "Steam" : isVndb ? "VNDB" : isBooth ? "BOOTH" : "DLsite"
        };
      } catch (e) { return { ok: false, url: "", hostLabel: "" }; }
    },

    showToast(msg) {
      let el = document.getElementById("toastMsg");
      if (!el) {
        el = document.createElement("div");
        el.id = "toastMsg"; el.className = "toast-msg";
        document.body.appendChild(el);
      }
      el.textContent = msg;
      el.classList.add("show");
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => el.classList.remove("show"), 3200);
    },

    // ---------- Sound ----------
    initAudio() {
      if (!this.audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.audioCtx = new AC();
      }
      if (this.audioCtx && this.audioCtx.state === "suspended") this.audioCtx.resume().catch(() => {});
    },
    playTone(freq = 784, endFreq = 1120, dur = 0.09, type = "triangle", vol = 0.08) {
      if (!this.soundEnabled) return;
      try {
        this.initAudio();
        if (!this.audioCtx) return;
        const now = this.audioCtx.currentTime;
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(gain); gain.connect(this.audioCtx.destination);
        osc.start(now); osc.stop(now + dur + 0.01);
      } catch (e) {}
    },
    playClick() { this.playTone(760, 1140, 0.08, "triangle", 0.08); },
    playCoin()  { this.playTone(987, 1318, 0.16, "sine", 0.1); },
    playFanfare() {
      if (!this.soundEnabled) return;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => setTimeout(() => this.playTone(f, f * 1.03, 0.18, "triangle", 0.09), i * 75));
    },

    // ---------- Level & Roles ----------
    getHeartsForLevel(lv) {
      if (lv <= 1) return 0;
      const n = lv - 1;
      return Math.floor(8 * n + 0.45 * Math.pow(n, 2.35) + 0.000004 * Math.pow(n, 4.3));
    },
    getLevelFromHearts(hearts) {
      const h = Math.max(0, Number(hearts) || 0);
      if (h < 8) return 1;
      let lv = Math.floor(Math.pow(h / 12, 0.42)) + 1;
      while (this.getHeartsForLevel(lv + 1) <= h) lv++;
      while (lv > 1 && this.getHeartsForLevel(lv) > h) lv--;
      return lv;
    },
    getLevelData(hearts) {
      const lv = this.getLevelFromHearts(hearts);
      const curMin = this.getHeartsForLevel(lv);
      const nextMin = this.getHeartsForLevel(lv + 1);
      const progress = Math.min(100, Math.floor(((hearts - curMin) / Math.max(1, nextMin - curMin)) * 100));
      return { level: lv, curMin, nextMin, progress };
    },
    getDonateTier(amount) {
      const amt = Number(amount) || 0;
      if (amt >= 1000) return 4;
      if (amt >= 500)  return 3;
      if (amt >= 300)  return 2;
      if (amt > 0)     return 1;
      return 0;
    },
    getEffectiveRoleTier(baseTier, donateAmount) {
      const t = Number(baseTier) || 0;
      if (t === 99) return 99;
      return Math.max(t, this.getDonateTier(donateAmount));
    },
    getRoleInfoByTier(tier) {
      return ROLE_TIERS.find(r => r.tier === Number(tier)) || ROLE_TIERS[ROLE_TIERS.length - 1];
    },
    getAvatarSrc(u) {
      const raw = (u && (u.customAvatar || u.avatarUrl)) || "";
      return (typeof raw === "string" && (raw.startsWith("https://") || raw.startsWith("data:image/")))
        ? raw : "https://cdn.discordapp.com/embed/avatars/0.png";
    },
    isDecorationUnlocked(decoId, uData) {
      if (!decoId || decoId === "none") return true;
      const u = uData || {};
      const days = Number(u.totalCheckins) || 0;
      const isVip = !!(Number(u.donateAmount) > 0 || u.devSupporter || Number(u.roleTier) > 0);
      if (decoId === "fox_ears") return days >= 1;
      if (decoId === "sakura") return days >= 3;
      if (decoId === "cyber") return days >= 7;
      if (decoId === "celestial") return isVip;
      if (decoId === "admin_cosmic") return Number(u.roleTier) === 99;
      return false;
    },
    getDecoSvg(decoId) {
      const f = AVATAR_DECORATIONS.find(x => x.id === decoId);
      return f ? f.svg : "";
    },
    getUserEco(uid) {
      const u = (uid && this.usersCache[uid]) ? this.usersCache[uid] : {};
      const today = this.getBangkokDateStr(0);
      const same = u.ecoDate === today;
      return {
        points: Math.max(0, Number(u.pawPoints) || 0),
        farmedToday: same ? (Number(u.ecoFarmToday) || 0) : 0,
        votesToday: same ? (Number(u.ecoVotesToday) || 0) : 0,
        evalBonusToday: same && !!u.ecoEvalBonus,
        commentBonusToday: same && !!u.ecoCommentBonus
      };
    },
    getNextVoteCost(votesToday) {
      if (votesToday < 5)  return { cost: 50,  label: "ราคาปกติ" };
      if (votesToday < 10) return { cost: 100, label: "เกินโควต้า x2" };
      if (votesToday < 15) return { cost: 250, label: "ทุ่มหนัก x5" };
      return                      { cost: 500, label: "โซนสุลต่าน x10" };
    },

    buildUserBadgesHtml(uid, u, limit = 0) {
      const tier = this.getEffectiveRoleTier(u.roleTier, u.donateAmount);
      const roleInfo = this.getRoleInfoByTier(tier);
      const lv = this.getLevelFromHearts(u.heartsClicked);
      const pills = [];
      if (roleInfo) pills.push(`<span class="role-pill tier-${tier}">${this.escapeHtml(roleInfo.name)}</span>`);
      if (u.devSupporter) pills.push(`<span class="role-pill patron">🕊️💎 ผู้พิทักษ์ผู้สร้างต้นฉบับ</span>`);
      if (u.s1HeartTopRank >= 1 && u.s1HeartTopRank <= 3) pills.push(`<span class="role-pill s1-leg">💖 ตำนาน SS1 #${u.s1HeartTopRank}</span>`);
      if (u.unlockedHorrorRole || u.unlockedCurseKing) pills.push(`<span class="role-pill horror">${u.unlockedCurseKing ? "👑👁️ ราชาคำสาป" : "🩸 ผู้ต้องคำสาป"}</span>`);
      if (Number(u.autoClickTier) >= 1) pills.push(`<span class="role-pill mystery">💎 ปริศนา Tier ${u.autoClickTier}</span>`);
      pills.push(`<span class="role-pill">⭐ Lv.${this.formatNum(lv)}</span>`);
      return limit > 0 ? pills.slice(0, limit).join("") : pills.join("");
    },

    // ---------- Theme ----------
    applyTheme() {
      const isLight = localStorage.getItem("bgt_theme_mode") === "light";
      document.body.classList.toggle("bgt-light-mode", isLight);
      const lbl = document.getElementById("ndThemeText");
      if (lbl) lbl.textContent = isLight ? "☀️ โหมดสว่าง" : "🌙 โหมดมืด";
    },
    toggleTheme() {
      this.playClick();
      const nextLight = !document.body.classList.contains("bgt-light-mode");
      try { localStorage.setItem("bgt_theme_mode", nextLight ? "light" : "dark"); } catch (e) {}
      this.applyTheme();
    },

    // ---------- Init Firebase & Auth ----------
    init() {
      this.applyTheme();
      this._initHoverCardDelegation();
      if (typeof firebase === "undefined") return this.showToast("⚠️ ไม่พบ Firebase SDK");
      if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
      this.db = firebase.database();

      this.db.ref("users").on("value", (snap) => {
        this.usersCache = snap.val() || {};
        this._onUsersCacheCbs.forEach(fn => fn(this.usersCache));
        if (this.currentUser) this.syncNavbarUserUI();
      });

      this.initAuth();
    },

    async initAuth() {
      const fromHash = this._readDiscordTokenFromHash();
      if (fromHash) {
        if (fromHash.error) {
          this.showToast("ล็อกอิน Discord ไม่สำเร็จ: " + fromHash.error);
        } else if (fromHash.token) {
          try { localStorage.setItem(DISCORD_TOKEN_KEY, JSON.stringify(fromHash)); } catch (e) {}
          await this._loadDiscordUser(fromHash.token, true);
          try {
            const ret = sessionStorage.getItem(RETURN_PAGE_KEY);
            sessionStorage.removeItem(RETURN_PAGE_KEY);
            if (ret && !location.pathname.endsWith(ret)) { location.href = ret; return; }
          } catch (e) {}
          return;
        }
      }

      try {
        const raw = localStorage.getItem(DISCORD_TOKEN_KEY);
        if (raw) {
          const obj = JSON.parse(raw);
          if (obj && obj.token && obj.expiresAt && Date.now() < obj.expiresAt) {
            await this._loadDiscordUser(obj.token, false);
            return;
          }
          localStorage.removeItem(DISCORD_TOKEN_KEY);
        }
      } catch (e) {}

      if (firebase.auth) {
        firebase.auth().onAuthStateChanged(async (u) => {
          if (u && !this.currentUser) {
            const isFb = Array.isArray(u.providerData) && u.providerData.some(p => p && p.providerId === "facebook.com");
            const uid = (isFb ? "fb_" : "g_") + u.uid;
            const cached = this.usersCache[uid] || {};
            this._setLoggedIn({
              id: uid,
              name: u.displayName || (isFb ? "Facebook User" : "Google User"),
              username: u.email || "",
              avatarUrl: cached.avatarUrl || u.photoURL || "https://cdn.discordapp.com/embed/avatars/0.png",
              roleTier: 0, inGuild: false, isVoteAdmin: false, provider: isFb ? "facebook" : "google"
            });
          } else if (!u && !this.currentUser) {
            this._setLoggedOut();
          }
        });
      } else {
        this._setLoggedOut();
      }
    },

    _readDiscordTokenFromHash() {
      const h = window.location.hash || "";
      if (!h.includes("access_token=") && !h.includes("error=")) return null;
      const p = new URLSearchParams(h.replace(/^#/, ""));
      try { history.replaceState(null, "", window.location.pathname + window.location.search); } catch (e) {}
      if (p.get("error")) return { error: p.get("error_description") || p.get("error") };

      let expected = null;
      try { expected = sessionStorage.getItem(DISCORD_STATE_KEY); sessionStorage.removeItem(DISCORD_STATE_KEY); } catch (e) {}
      if (!expected || p.get("state") !== expected) return { error: "state ไม่ตรงกัน" };
      const expiresIn = parseInt(p.get("expires_in") || "604800", 10);
      return { token: p.get("access_token"), expiresAt: Date.now() + (isNaN(expiresIn) ? 604800 : expiresIn) * 1000 };
    },

    async _loadDiscordUser(token, isFresh) {
      try {
        const res = await fetch(DISCORD_API + "/users/@me", { headers: { Authorization: "Bearer " + token } });
        if (res.status === 401) throw new Error("TOKEN_INVALID");
        if (!res.ok) throw new Error("FETCH_FAILED");
        const user = await res.json();
        const uid = String(user.id);

        let roleTier = 0, inGuild = false, nick = null, isVoteAdmin = false;
        try {
          const memRes = await fetch(`${DISCORD_API}/users/@me/guilds/${DISCORD_GUILD_ID}/member`, {
            headers: { Authorization: "Bearer " + token }
          });
          if (memRes.ok) {
            const mem = await memRes.json();
            inGuild = true; nick = mem.nick || null;
            const roles = Array.isArray(mem.roles) ? mem.roles : [];
            isVoteAdmin = roles.includes(VOTE_ADMIN_ROLE_ID);
            for (const r of ROLE_TIERS) { if (roles.includes(r.id)) { roleTier = r.tier; break; } }
            try { localStorage.setItem(`${DISCORD_MEMBER_CACHE_KEY}_${uid}`, JSON.stringify({ roleTier, inGuild, isVoteAdmin, nick })); } catch (e) {}
          } else {
            const cRaw = localStorage.getItem(`${DISCORD_MEMBER_CACHE_KEY}_${uid}`);
            if (cRaw) { const c = JSON.parse(cRaw); roleTier = Number(c.roleTier) || 0; inGuild = !!c.inGuild; isVoteAdmin = !!c.isVoteAdmin; nick = c.nick || null; }
          }
        } catch (e) {}

        const avatarUrl = user.avatar
          ? `https://cdn.discordapp.com/avatars/${uid}/${user.avatar}.${String(user.avatar).startsWith("a_") ? "gif" : "png"}?size=128`
          : `https://cdn.discordapp.com/embed/avatars/0.png`;

        this._setLoggedIn({
          id: uid, name: nick || user.global_name || user.username || "Discord User",
          username: user.username || "", avatarUrl, roleTier, inGuild, isVoteAdmin, provider: "discord"
        });
        if (isFresh) this.showToast(`🎉 ยินดีต้อนรับ ${nick || user.global_name || user.username} เข้าสู่ BGT!`);
      } catch (err) {
        if (err && err.message === "TOKEN_INVALID") { try { localStorage.removeItem(DISCORD_TOKEN_KEY); } catch (e) {} }
        this._setLoggedOut();
      }
    },

    async refreshDiscordRole() {
      const raw = localStorage.getItem(DISCORD_TOKEN_KEY);
      if (!raw) return this.openLoginModal("เซสชันหมดอายุ กรุณาล็อกอิน Discord ใหม่ครับ");
      const obj = JSON.parse(raw);
      await this._loadDiscordUser(obj.token, false);
      this.showToast("🔄 อัปเดตยศ Discord เรียบร้อยแล้ว!");
    },

    _setLoggedIn(profile) {
      const cached = this.usersCache[profile.id] || {};
      profile.roleTier = this.getEffectiveRoleTier(profile.roleTier, cached.donateAmount);
      this.currentUser = profile;

      if (this.db) {
        const info = this.getRoleInfoByTier(profile.roleTier);
        this.db.ref("users/" + profile.id).update({
          name: profile.name, username: profile.username, avatarUrl: profile.avatarUrl,
          provider: profile.provider, roleTier: profile.roleTier, roleName: info ? info.name : "",
          lastSeen: firebase.database.ServerValue.TIMESTAMP
        }).catch(() => {});
      }
      this.syncNavbarUserUI();
      this._onUserChangeCbs.forEach(fn => fn(profile));
    },

    _setLoggedOut() {
      this.currentUser = null;
      this.syncNavbarUserUI();
      this._onUserChangeCbs.forEach(fn => fn(null));
    },

    syncNavbarUserUI() {
      const loginBtn = document.getElementById("navLoginBtn");
      const wrap = document.getElementById("navUserWrap");
      const ptsPill = document.getElementById("navTopPointsPill");
      if (!loginBtn || !wrap) return;

      if (!this.currentUser) {
        loginBtn.style.display = "inline-block"; wrap.style.display = "none"; return;
      }
      loginBtn.style.display = "none"; wrap.style.display = "flex";

      const u = this.usersCache[this.currentUser.id] || {};
      const effTier = this.getEffectiveRoleTier(this.currentUser.roleTier, u.donateAmount);
      this.currentUser.roleTier = effTier;
      const roleInfo = this.getRoleInfoByTier(effTier);

      const avEl = document.getElementById("navAvatarImg");
      const nameEl = document.getElementById("navUserName");
      const roleEl = document.getElementById("navUserRole");
      if (avEl) avEl.src = this.getAvatarSrc({ ...this.currentUser, ...u });
      if (nameEl) nameEl.textContent = u.customName || this.currentUser.name;
      if (roleEl) roleEl.textContent = roleInfo ? roleInfo.name : "สมาชิก BGT";
      if (ptsPill) ptsPill.textContent = `💠 ${this.formatCompact(this.getUserEco(this.currentUser.id).points)}`;
    },

    openLoginModal(reason = "") {
      this.playClick();
      let modal = document.getElementById("bgtLoginModal");
      if (!modal) {
        modal = document.createElement("div");
        modal.id = "bgtLoginModal"; modal.className = "modal-overlay";
        modal.onclick = (e) => { if (e.target === modal) modal.style.display = "none"; };
        modal.innerHTML = `
          <div class="modal-box" style="text-align:center;">
            <div style="font-size:2.4rem; margin-bottom:6px;">🔐🐾</div>
            <h2 style="margin:0 0 6px; font-family:'Kanit',sans-serif;">เข้าสู่ระบบ BGT</h2>
            <p id="bgtLoginReason" style="font-size:0.86rem; color:#fde047; margin:0 0 12px; display:none;"></p>
            <p style="font-size:0.84rem; color:#94a3b8; margin:0 0 16px;">ปลอดภัย 100% ผ่านบัญชีทางการ • เชื่อมยศและผลึก BGT ใช้ได้ทั้งหน้ากิจกรรมและหน้ามินิเกม</p>
            <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:14px;">
              <button type="button" class="bgt-btn btn-discord" onclick="BGT.loginDiscord()">💬 เข้าสู่ระบบด้วย Discord (รับยศในดิส)</button>
              <button type="button" class="bgt-btn" style="background:#fff; color:#0f172a;" onclick="BGT.loginGoogle()">📧 เข้าสู่ระบบด้วย Google / Gmail</button>
              <button type="button" class="bgt-btn" style="background:#1877F2;" onclick="BGT.loginFacebook()">📘 เข้าสู่ระบบด้วย Facebook</button>
            </div>
            <button type="button" class="bgt-btn btn-ghost" style="width:100%;" onclick="document.getElementById('bgtLoginModal').style.display='none'">ยกเลิก</button>
          </div>`;
        document.body.appendChild(modal);
      }
      const rEl = document.getElementById("bgtLoginReason");
      if (rEl) { rEl.textContent = reason; rEl.style.display = reason ? "block" : "none"; }
      modal.style.display = "flex";
    },

    loginDiscord() {
      const arr = new Uint8Array(16);
      (window.crypto || window.msCrypto).getRandomValues(arr);
      const state = Array.from(arr).map(b => b.toString(16).padStart(2, "0")).join("");
      try {
        sessionStorage.setItem(DISCORD_STATE_KEY, state);
        if (location.pathname.includes("minigames.html")) sessionStorage.setItem(RETURN_PAGE_KEY, "minigames.html");
      } catch (e) {}
      const params = new URLSearchParams({
        client_id: DISCORD_CLIENT_ID, redirect_uri: DISCORD_REDIRECT_URI,
        response_type: "token", scope: DISCORD_SCOPE, state, prompt: "none"
      });
      window.location.href = "https://discord.com/oauth2/authorize?" + params.toString();
    },

    async loginGoogle() {
      try {
        const res = await firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider());
        const u = res.user; if (!u) return;
        document.getElementById("bgtLoginModal").style.display = "none";
        this._setLoggedIn({
          id: "g_" + u.uid, name: u.displayName || "Google User", username: u.email || "",
          avatarUrl: u.photoURL || "https://cdn.discordapp.com/embed/avatars/0.png",
          roleTier: 0, inGuild: false, isVoteAdmin: false, provider: "google"
        });
        this.showToast(`🎉 ล็อกอินสำเร็จ! ยินดีต้อนรับ ${u.displayName}`);
      } catch (e) { this.showToast("⚠️ ล็อกอิน Google ไม่สำเร็จ: " + (e.message || "")); }
    },

    async loginFacebook() {
      try {
        const res = await firebase.auth().signInWithPopup(new firebase.auth.FacebookAuthProvider());
        const u = res.user; if (!u) return;
        document.getElementById("bgtLoginModal").style.display = "none";
        this._setLoggedIn({
          id: "fb_" + u.uid, name: u.displayName || "Facebook User", username: u.email || "",
          avatarUrl: u.photoURL || "https://cdn.discordapp.com/embed/avatars/0.png",
          roleTier: 0, inGuild: false, isVoteAdmin: false, provider: "facebook"
        });
        this.showToast(`🎉 ล็อกอินสำเร็จ! ยินดีต้อนรับ ${u.displayName}`);
      } catch (e) { this.showToast("⚠️ ล็อกอิน Facebook ไม่สำเร็จ: " + (e.message || "")); }
    },

    logout() {
      this.playClick();
      try { localStorage.removeItem(DISCORD_TOKEN_KEY); } catch (e) {}
      if (firebase.auth && firebase.auth().currentUser) firebase.auth().signOut().catch(() => {});
      this._setLoggedOut();
      this.showToast("👋 ออกจากระบบเรียบร้อยแล้ว");
    },

    claimDailyCheckin() {
      if (!this.currentUser) return this.openLoginModal("🔐 กรุณาเข้าสู่ระบบก่อนกดเช็กอินรายวันครับ");
      if (!this.db) return;
      this.playClick();
      const uid = this.currentUser.id;
      const u = this.usersCache[uid] || {};
      const today = this.getBangkokDateStr(0);
      const yesterday = this.getBangkokDateStr(-1);
      if (u.lastCheckinDate === today) {
        return this.showToast(`✅ วันนี้เช็กอินแล้วครับ (สตรีค ${u.checkinStreak || 1} วัน) กลับมาใหม่พรุ่งนี้นะ!`);
      }
      const nextStreak = (u.lastCheckinDate === yesterday) ? ((Number(u.checkinStreak) || 0) + 1) : 1;
      const effTier = this.getEffectiveRoleTier(this.currentUser.roleTier, u.donateAmount);
      const vipBonus = effTier >= 4 ? 500 : effTier === 3 ? 350 : effTier === 2 ? 200 : effTier === 1 ? 100 : 0;
      const ptsGain = 200 + Math.min(nextStreak, 10) * 10 + vipBonus;
      const heartGain = 50 + Math.min(nextStreak, 7) * 10;

      const updates = {};
      updates[`users/${uid}/lastCheckinDate`] = today;
      updates[`users/${uid}/checkinStreak`] = nextStreak;
      updates[`users/${uid}/totalCheckins`] = (Number(u.totalCheckins) || 0) + 1;
      updates[`users/${uid}/pawPoints`] = firebase.database.ServerValue.increment(ptsGain);
      updates[`users/${uid}/heartsClicked`] = firebase.database.ServerValue.increment(heartGain);
      updates["bgt_hearts"] = firebase.database.ServerValue.increment(heartGain);

      this.db.ref().update(updates).then(() => {
        this.playFanfare();
        this.showToast(`📅 เช็กอินวันที่ ${nextStreak}! รับ +${ptsGain} 💠 และ +${heartGain} ❤️`);
      }).catch(() => this.showToast("⚠️ เช็กอินไม่สำเร็จ ลองใหม่อีกครั้ง"));
    },

    // ---------- Hover Profile Card ----------
    _initHoverCardDelegation() {
      let hideTimer = null;
      const showCard = (uid, anchor) => {
        let card = document.getElementById("bgtHoverCard");
        if (!card) {
          card = document.createElement("div");
          card.id = "bgtHoverCard"; card.className = "user-hover-card";
          card.innerHTML = `<div class="uhc-banner" id="uhcBanner"></div><div class="uhc-body"><img class="uhc-av" id="uhcAv" src="" referrerpolicy="no-referrer"><div style="font-family:'Kanit',sans-serif; font-size:1.08rem; font-weight:700; margin:6px 0;" id="uhcName"></div><div id="uhcBio" style="font-size:0.78rem; color:#cbd5e1; margin-bottom:8px;"></div><div id="uhcBadges" style="display:flex; flex-wrap:wrap; gap:4px; margin-bottom:8px;"></div><div id="uhcStats" style="font-size:0.78rem; color:#fde68a; background:#1e1f22; padding:6px 10px; border-radius:8px;"></div></div>`;
          document.body.appendChild(card);
        }
        const u = this.usersCache[uid] || {};
        const banner = document.getElementById("uhcBanner");
        if (u.bannerUrl && u.bannerUrl.startsWith("linear-gradient")) banner.style.background = u.bannerUrl;
        else if (u.bannerUrl) banner.style.backgroundImage = `url("${u.bannerUrl.replace(/"/g, "%22")}")`;
        else banner.style.background = "linear-gradient(135deg, #312e81, #be123c)";

        document.getElementById("uhcAv").src = this.getAvatarSrc(u);
        document.getElementById("uhcName").textContent = u.customName || u.name || "สมาชิก BGT";
        const bioEl = document.getElementById("uhcBio");
        bioEl.textContent = u.bio || ""; bioEl.style.display = u.bio ? "block" : "none";
        document.getElementById("uhcBadges").innerHTML = this.buildUserBadgesHtml(uid, u);
        document.getElementById("uhcStats").textContent = `❤️ ${this.formatCompact(u.heartsClicked || 0)} • 🎁 ฿${this.formatNum(u.donateAmount || 0)} • 💠 ${this.formatCompact(u.pawPoints || 0)}`;

        card.style.display = "block";
        const rect = anchor.getBoundingClientRect();
        let left = rect.right + 10;
        if (left + 295 > window.innerWidth) left = Math.max(10, rect.left - 300);
        let top = Math.min(window.innerHeight - 280, Math.max(70, rect.top));
        card.style.left = left + "px"; card.style.top = top + "px";
      };

      document.addEventListener("mouseover", e => {
        if (e.target.closest("#bgtHoverCard")) { clearTimeout(hideTimer); return; }
        const t = e.target.closest("[data-uid]");
        if (t && t.dataset.uid) { clearTimeout(hideTimer); showCard(t.dataset.uid, t); }
      });
      document.addEventListener("mouseout", e => {
        if (e.target.closest("[data-uid]") || e.target.closest("#bgtHoverCard")) {
          clearTimeout(hideTimer);
          hideTimer = setTimeout(() => { const c = document.getElementById("bgtHoverCard"); if (c) c.style.display = "none"; }, 220);
        }
      });
      document.addEventListener("click", e => {
        if (e.target.closest("#bgtHoverCard")) return;
        const t = e.target.closest("[data-uid]");
        if (t && t.dataset.uid && !e.target.closest("button,a,input")) showCard(t.dataset.uid, t);
        else { const c = document.getElementById("bgtHoverCard"); if (c) c.style.display = "none"; }
      });
    }
  };

  global.BGT = BGT;
})(window);
