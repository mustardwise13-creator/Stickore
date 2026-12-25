(function () {
  if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const rad = typeof r === "number" ? r : 0;
      this.beginPath(); this.moveTo(x + rad, y); this.lineTo(x + w - rad, y);
      this.quadraticCurveTo(x + w, y, x + w, y + rad); this.lineTo(x + w, y + h - rad);
      this.quadraticCurveTo(x + w, y + h, x + w - rad, y + h); this.lineTo(x + rad, y + h);
      this.quadraticCurveTo(x, y + h, x, y + h - rad); this.lineTo(x, y + rad);
      this.quadraticCurveTo(x, y, x + rad, y); this.closePath(); return this;
    };
  }

  const STORAGE_USERS_KEY = "sticking_users_v1";
  const STORAGE_SESSION_KEY = "sticking_active_user_v1";
  const STORAGE_SESSION_TOKEN_KEY = "sticking_session_token_v1";
  const STORAGE_PLATFORM_KEY = "sticking_platform_v2";

  // PUT YOUR EXACT GMAIL HERE (and in Cloudflare Pages Environment Variables):
  const OWNER_EMAIL = ""; // e.g. "mustardwise13@gmail.com"
  let GOOGLE_CLIENT_ID = ""; // Auto-fetched from /api/google-auth (never put secrets here)

  const STARTER_FREE_CROWNS = 1000;
  const MIN_CASHOUT_CROWNS = 10;
  const PAYOUT_RATE_INR = 1.0;
  const CASHOUT_FEE_PCT = 0.02;
  const CREATOR_PRO_COST = 50;
  const FREE_DAILY_CREDITS = 10;
  const COIN_HTML = '<svg class="sk-coin" aria-hidden="true"><use href="#sk-crown-svg"></use></svg>';
  const memStore = {};

  const PLAN_TIERS = [
    { id: "solo",  name: "Solo",           priceInr: 49,  crownPrice: 49,  seats: 1,  perSeat: "₹49 / person",  desc: "Sell in Marketplace + 100 daily credits." },
    { id: "squad", name: "Squad",          priceInr: 149, crownPrice: 149, seats: 5,  perSeat: "~₹30 / person", desc: "5 shared seats in 1 private Circle + selling + 100 credits/day.", featured: true },
    { id: "club",  name: "Club",           priceInr: 249, crownPrice: 249, seats: 10, perSeat: "~₹25 / person", desc: "10 shared seats for clubs or friend teams + selling + 100 credits/day." },
    { id: "class", name: "Class / School", priceInr: 499, crownPrice: 499, seats: 30, perSeat: "~₹17 / person", desc: "30 shared seats for classrooms + selling + 100 credits/day." },
  ];

  function uiIcon(name, cls = "") {
    return `<svg class="ui-ico ${cls}" aria-hidden="true"><use href="#ico-${name}"></use></svg>`;
  }

  const PERSONA_ROLES = [
    { id: "dev",        icon: "code",    label: "Developer / Coder" },
    { id: "student",    icon: "news",    label: "Student / Learner" },
    { id: "game_dev",   icon: "play",    label: "Game Creator" },
    { id: "architect",  icon: "ruler",   label: "Architect / 3D Maker" },
    { id: "ai_builder", icon: "bot",     label: "AI & Bot Builder" },
    { id: "artist",     icon: "palette", label: "Artist / Sticker Maker" },
    { id: "writer",     icon: "pen",     label: "Writer / Educator" },
    { id: "musician",   icon: "zap",     label: "Musician / Audio Producer" },
    { id: "filmmaker",  icon: "camera",  label: "Filmmaker / Motion" },
    { id: "hardware",   icon: "tools",   label: "Hardware / Robotics" },
    { id: "brand",      icon: "sparkle", label: "Brand / UI-UX / Growth" },
    { id: "founder",    icon: "rocket",  label: "Indie Founder / Seller" },
  ];

  const ALL_GUILDS = [
    { id: "game",     icon: "play",    name: "Game Devs & Interactive" },
    { id: "arch",     icon: "ruler",   name: "Architects & Spatial" },
    { id: "ai",       icon: "bot",     name: "AI Bot & Agent Builders" },
    { id: "art",      icon: "palette", name: "2D/3D, Stickers & Merch" },
    { id: "writers",  icon: "pen",     name: "Writers & Educators" },
    { id: "web",      icon: "code",    name: "Web, App & Tool Makers" },
    { id: "audio",    icon: "zap",     name: "Audio, Music & Voice" },
    { id: "film",     icon: "camera",  name: "Filmmakers & Motion" },
    { id: "hardware", icon: "tools",   name: "Hardware, Robotics & Rescue" },
    { id: "brand",    icon: "sparkle", name: "Brand, UI/UX & Growth" },
  ];

  let _ownerUnlocked = false, _ownerToken = null, _ownerAttempts = 0, _ownerLockUntil = 0;
  let _ownerSetupTriggered = false, _challengeToken = null, _pendingOtp = null, _otpTimerInterval = null;
  let _pendingManifestItems = [], _pendingAdImgSrc = "", _activePopupAd = null, _activeRzpTier = null;
  let _selectedPersonaRoles = [], _selectedPersonaGuilds = [];
  let _adTargetPersonas = [], _adTargetGuilds = [];

  function isLocalhost() {
    const h = location.hostname;
    return h === "localhost" || h === "127.0.0.1" || location.protocol === "file:";
  }
  function storeGet(k) { try { return localStorage.getItem(k); } catch { return memStore[k] || null; } }
  function storeSet(k, v) { try { localStorage.setItem(k, v); } catch { memStore[k] = v; } }
  function storeRemove(k) { try { localStorage.removeItem(k); } catch { delete memStore[k]; } }

  function escHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeHttpUrl(url) {
    const s = String(url ?? "").trim();
    if (!s) return "";
    if (s.startsWith("#")) return /^#[a-z0-9_-]{1,40}$/i.test(s) ? s : "";
    try {
      const parsed = new URL(s);
      return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : "";
    } catch { return ""; }
  }

  function safeImgUrl(url) {
    const s = String(url ?? "").trim();
    if (!s) return "";
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(s)) return s;
    try {
      const parsed = new URL(s);
      return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : "";
    } catch { return ""; }
  }

  function safeDownloadUrl(url) {
    const s = String(url ?? "").trim();
    if (!s) return "";
    if (/^data:(image\/(png|jpeg|jpg|webp|gif)|text\/(plain|css|markdown)|application\/json|audio\/(mpeg|wav));base64,[A-Za-z0-9+/=]+$/i.test(s)) {
      return s;
    }
    try {
      const parsed = new URL(s);
      return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : "";
    } catch { return ""; }
  }

  async function sha256Hex(text) {
    if (crypto?.subtle) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(text)));
      return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
    }
    let h = 0; const s = String(text);
    for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    return Math.abs(h).toString(16);
  }

  function isClientTokenFresh(token) {
    if (!token) return false;
    if (isLocalhost() && token === "LOCAL_SESSION") return true;
    try {
      const [payload] = String(token).split("."); if (!payload) return false;
      const b64 = payload.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((payload.length + 3) % 4);
      const data = JSON.parse(atob(b64));
      return Boolean(data?.verified && typeof data.exp === "number" && Date.now() < data.exp);
    } catch { return false; }
  }

  const DEFAULT_OFFICIAL = [
    { id: "duck",   name: "Animated Duck",  price: 0,   maxCopies: 0,   remaining: 0,   isBuiltin: true, isOfficial: true, guild: "art" },
    { id: "star",   name: "Sparkle Star",   price: 0,   maxCopies: 0,   remaining: 0,   isBuiltin: true, isOfficial: true, guild: "art" },
    { id: "bolt",   name: "Neon Bolt",      price: 10,  maxCopies: 0,   remaining: 0,   isBuiltin: true, isOfficial: true, guild: "brand" },
    { id: "flower", name: "Sunny Flower",   price: 30,  maxCopies: 0,   remaining: 0,   isBuiltin: true, isOfficial: true, guild: "art" },
    { id: "rocket", name: "Rocket Ship",    price: 40,  maxCopies: 0,   remaining: 0,   isBuiltin: true, isOfficial: true, guild: "game" },
    { id: "heart",  name: "Bouncing Heart", price: 75,  maxCopies: 100, remaining: 100, isBuiltin: true, isOfficial: true, guild: "art" },
    { id: "crown",  name: "stickore Crown", price: 120, maxCopies: 25,  remaining: 25,  isBuiltin: true, isOfficial: true, guild: "brand" },
  ];

  const state = {
    user: null, email: "", phone: "", verified: false, sessionToken: "", hand: null, currentView: "login", activeStream: null,
    designGuildFilter: "all", marketSearch: "", pendingSellEval: null,
    serverHasMembership: false, serverDailyCredits: null,
    cal: { image: null, mode: "pen", penLines: [], handLines: [], dragging: false, startPt: null, liveLine: null },
    meas: { image: null, mode: "hand", handLines: [], objLines: [], cmPerPx: null, objDims: null, dragging: false, startPt: null, liveLine: null },
    studio: {
      image: null, cmPerPx: null, tool: "select", isDrawing: false, tempPoints: [], rectStart: null, liveRect: null,
      figurePoints: null, layers: [], selectedId: null, customArtImages: [], selectedAiId: null,
      dragAction: null, dragCorner: null, dragStartPt: null, origLayer: null,
    },
  };

  function uid(p = "L_") { return p + Math.random().toString(36).slice(2, 9); }
  function getUsers() { try { return JSON.parse(storeGet(STORAGE_USERS_KEY)) || {}; } catch { return {}; } }
  function saveUsers(u) {
    storeSet(STORAGE_USERS_KEY, JSON.stringify(u));
    if (state.user && u[state.user] && state.sessionToken) pushMeToCloud(state.user, u[state.user]);
  }
  function ensureUserFields(u) {
    if ("password" in u) delete u.password;
    if (typeof u.stickers !== "number") u.stickers = STARTER_FREE_CROWNS;
    if (!u.got1000Starter) { if (u.stickers < STARTER_FREE_CROWNS) u.stickers = STARTER_FREE_CROWNS; u.got1000Starter = true; }
    if (typeof u.earnedStickers !== "number") u.earnedStickers = 0;
    if (typeof u.pendingPayoutCrowns !== "number") u.pendingPayoutCrowns = 0;
    if (typeof u.salesCount !== "number") u.salesCount = 0;
    if (typeof u.taxPaidTotal !== "number") u.taxPaidTotal = 0;
    if (typeof u.isCreatorPro !== "boolean") u.isCreatorPro = false;
    if (!u.catEarnings) u.catEarnings = { bots: 0, press: 0, designs: 0, others: 0 };
    if (!Array.isArray(u.ownedItems)) u.ownedItems = ["duck", "star"];
    if (!Array.isArray(u.ownedImages)) u.ownedImages = [];
    if (!Array.isArray(u.personaRoles)) u.personaRoles = [];
    if (!Array.isArray(u.guildTags)) u.guildTags = [];
    if (typeof u.expLevel !== "string") u.expLevel = "beginner";
    if (typeof u.bio !== "string") u.bio = "";
    if (typeof u.profileCompleted !== "boolean") u.profileCompleted = false;
    if (!Array.isArray(u.seenAdIds)) u.seenAdIds = [];
    if (!Array.isArray(u.likedArticleIds)) u.likedArticleIds = [];
    if (!u.dailyCredits || typeof u.dailyCredits !== "object") u.dailyCredits = { date: istTodayKey(), used: 0 };
    return u;
  }

  function istTodayKey() {
    const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    return ist.toISOString().slice(0, 10);
  }

  function makePresetMemeDataUrl(title, badgeText, bg, fg) {
    const c = document.createElement("canvas"); c.width = 240; c.height = 240; const ctx = c.getContext("2d");
    ctx.fillStyle = bg; ctx.roundRect(12, 12, 216, 216, 32); ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = fg; ctx.stroke();
    ctx.fillStyle = fg; ctx.font = "900 42px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(badgeText, 120, 98);
    ctx.font = "900 22px Impact, system-ui, sans-serif"; ctx.fillText(title.toUpperCase(), 120, 178, 190);
    return c.toDataURL("image/png");
  }

  function getPlatformData() {
    let raw = null;
    try { raw = JSON.parse(storeGet(STORAGE_PLATFORM_KEY)); } catch {}
    if (raw && Array.isArray(raw.officialCatalog) && Array.isArray(raw.marketItems)) {
      raw.economyStage = 1;
      if (typeof raw.taxPercent !== "number") raw.taxPercent = 30;
      if (!raw.acc1Label) raw.acc1Label = "tax-vault@stickore.app";
      if (!raw.acc2Label) raw.acc2Label = "business-payout@stickore.app";
      if (typeof raw.acc1Balance !== "number") raw.acc1Balance = raw.totalTaxCollected || 0;
      if (typeof raw.acc2Balance !== "number") raw.acc2Balance = raw.totalOfficialRevenue || 0;
      if (typeof raw.adRevenueCrowns !== "number") raw.adRevenueCrowns = 0;
      if (!Array.isArray(raw.ads)) raw.ads = [];
      if (!raw.articleLikeState || typeof raw.articleLikeState !== "object") raw.articleLikeState = {};
      if (!Array.isArray(raw.myCircles)) raw.myCircles = [];
      if (!Array.isArray(raw.payoutRequests)) raw.payoutRequests = [];
      if (!Array.isArray(raw.auditLog)) raw.auditLog = [];
      if (!Array.isArray(raw.markedItemIds)) raw.markedItemIds = [];
      return raw;
    }

    const seeded = {
      economyStage: 1, taxPercent: 30,
      acc1Label: "tax-vault@stickore.app", acc2Label: "business-payout@stickore.app",
      acc1Balance: 0, acc2Balance: 0, totalTaxCollected: 0, totalOfficialRevenue: 0, adRevenueCrowns: 0,
      mainOwnerEmail: OWNER_EMAIL.toLowerCase(),
      markedItemIds: ["mkt_drag"], ads: [], articleLikeState: {}, myCircles: [], payoutRequests: [],
      auditLog: ["Security audit log initialized."],
      transactions: ["stickore Sandbox active (1,000 free Crowns). Real-money features remain locked."],
      officialCatalog: JSON.parse(JSON.stringify(DEFAULT_OFFICIAL)),
      marketItems: [
        { id: "mkt_frog",  title: "No Homework",     category: "Meme",   guild: "art",  seller: "maya",  price: 0,  maxCopies: 0,  remaining: 0,  hash: "p1", imgSrc: makePresetMemeDataUrl("NO HOMEWORK", "CHILL", "#166534", "#dcfce7") },
        { id: "mkt_alert", title: "Hands Off Bag",   category: "Meme",   guild: "art",  seller: "rohan", price: 10, maxCopies: 0,  remaining: 0,  hash: "p2", imgSrc: makePresetMemeDataUrl("HANDS OFF", "ALERT", "#991b1b", "#fef08a") },
        { id: "mkt_cat",   title: "Astro Patch",     category: "Design", guild: "game", seller: "zara",  price: 35, maxCopies: 0,  remaining: 0,  hash: "p3", imgSrc: makePresetMemeDataUrl("ASTRO", "ORBIT", "#312e81", "#e0e7ff") },
        { id: "mkt_drag",  title: "Gold Crest Art",  category: "Design", guild: "art",  seller: "kuro",  price: 60, maxCopies: 20, remaining: 20, hash: "p4", imgSrc: makePresetMemeDataUrl("GOLD CREST", "APEX", "#451a03", "#fde047") },
      ],
      packs: [{ id: "pack_starter", title: "School Vibe Pack", seller: "rohan", price: 35, itemIds: ["mkt_frog", "mkt_alert", "mkt_cat"] }],
      customAIs: [
        { id: "ai_cyber",  name: "Cyber Neon AI",   seller: "kuro",     style: "cyber-neon",    price: 25, desc: "Glowing circuits adapted to your object." },
        { id: "ai_kawaii", name: "Kawaii Patch AI", seller: "maya",     style: "kawaii-pastel", price: 20, desc: "Pastel badges fitted to your figure." },
        { id: "ai_meme",   name: "Retro Poster AI", seller: "memeking", style: "retro-meme",    price: 15, desc: "Bold poster stickers with reactive icons." },
      ],
    };
    storeSet(STORAGE_PLATFORM_KEY, JSON.stringify(seeded));
    return seeded;
  }

  function savePlatformData(d) {
    d.economyStage = 1;
    storeSet(STORAGE_PLATFORM_KEY, JSON.stringify(d));
  }

  function authHeaders(includeOwner = false) {
    const h = { "Content-Type": "application/json" };
    if (state.sessionToken) h.Authorization = `Bearer ${state.sessionToken}`;
    if (includeOwner && _ownerToken) h["X-Owner-Token"] = _ownerToken;
    return h;
  }

  async function syncFromCloud() {
    if (isLocalhost() || !state.sessionToken) return { ok: true };
    try {
      const res = await fetch("/api/store", { headers: authHeaders(Boolean(_ownerToken)) });
      if (res.status === 401) return { ok: false, unauthorized: true };
      const json = await res.json().catch(() => null);
      const pill = document.getElementById("cloud-sync-pill");
      if (json?.mode === "cloudflare-kv" && pill) pill.textContent = "Cloud Synced";

      if (json?.ok && json.platform) {
        const localP = getPlatformData(), cp = json.platform;
        localP.economyStage = 1;
        if (typeof cp.taxPercent === "number") localP.taxPercent = cp.taxPercent;
        if (Array.isArray(cp.markedItemIds)) localP.markedItemIds = cp.markedItemIds;
        if (Array.isArray(cp.officialCatalog) && cp.officialCatalog.length) localP.officialCatalog = cp.officialCatalog;
        if (Array.isArray(cp.marketItems)) localP.marketItems = cp.marketItems;
        if (Array.isArray(cp.packs)) localP.packs = cp.packs;
        if (Array.isArray(cp.customAIs)) localP.customAIs = cp.customAIs;
        if (Array.isArray(cp.ads)) localP.ads = cp.ads;
        if (Array.isArray(cp.transactions)) localP.transactions = cp.transactions;
        if (cp.articleLikeState && typeof cp.articleLikeState === "object") localP.articleLikeState = cp.articleLikeState;
        if (Array.isArray(cp.myCircles)) localP.myCircles = cp.myCircles;
        if (typeof json.hasActiveMembership === "boolean") state.serverHasMembership = json.hasActiveMembership;
        if (json.dailyCredits && typeof json.dailyCredits === "object") state.serverDailyCredits = json.dailyCredits;
        if (json.isOwner && _ownerToken) {
          if (cp.acc1Label) localP.acc1Label = cp.acc1Label;
          if (cp.acc2Label) localP.acc2Label = cp.acc2Label;
          if (typeof cp.acc1Balance === "number") localP.acc1Balance = cp.acc1Balance;
          if (typeof cp.acc2Balance === "number") localP.acc2Balance = cp.acc2Balance;
          if (typeof cp.adRevenueCrowns === "number") localP.adRevenueCrowns = cp.adRevenueCrowns;
          if (Array.isArray(cp.payoutRequests)) localP.payoutRequests = cp.payoutRequests;
          if (Array.isArray(cp.auditLog)) localP.auditLog = cp.auditLog;
        }
        storeSet(STORAGE_PLATFORM_KEY, JSON.stringify(localP));
      }

      if (json?.ok && json.publicProfiles && typeof json.publicProfiles === "object") {
        const localU = getUsers();
        for (const [uname, pub] of Object.entries(json.publicProfiles)) {
          if (!localU[uname]) localU[uname] = ensureUserFields({});
          localU[uname].personaRoles = pub.personaRoles || [];
          localU[uname].guildTags = pub.guildTags || [];
          localU[uname].expLevel = pub.expLevel || "beginner";
          localU[uname].bio = pub.bio || "";
          localU[uname].isCreatorPro = Boolean(pub.isCreatorPro);
          localU[uname].verified = Boolean(pub.verified);
        }
        if (json.myUsername && json.me) {
          localU[json.myUsername] = ensureUserFields(json.me);
        }
        storeSet(STORAGE_USERS_KEY, JSON.stringify(localU));
      }
      return { ok: true };
    } catch { return { ok: true }; }
  }

  function pushMeToCloud(username, userRec) {
    if (isLocalhost() || !state.sessionToken) return;
    const { password, sessionToken, ...safeProfile } = userRec;
    fetch("/api/store?scope=me", {
      method: "POST", headers: authHeaders(false),
      body: JSON.stringify({ username, profile: safeProfile }),
    }).catch(() => {});
  }

  function pushCommunityActionToCloud(action, payload) {
    if (isLocalhost() || !state.sessionToken) return;
    return fetch("/api/store?scope=community", {
      method: "POST", headers: authHeaders(false),
      body: JSON.stringify({ action, payload }),
    }).catch(() => null);
  }

  function pushOwnerPlatformToCloud(d) {
    if (isLocalhost() || !state.sessionToken || !_ownerToken) return;
    fetch("/api/store?scope=owner", {
      method: "POST", headers: authHeaders(true),
      body: JSON.stringify(d),
    }).catch(() => {});
  }

  function addAuditLog(msg) {
    const p = getPlatformData(); p.auditLog.unshift(`[${new Date().toLocaleTimeString()}] ${msg}`);
    p.auditLog = p.auditLog.slice(0, 35); savePlatformData(p);
    if (_ownerUnlocked) pushOwnerPlatformToCloud(p);
  }
  function getCurrentUserRecord() { const u = getUsers(); return (!state.user || !u[state.user]) ? null : ensureUserFields(u[state.user]); }
  function saveUserHand(handData) {
    const u = getUsers(); if (!state.user || !u[state.user]) return;
    u[state.user].hand = handData; saveUsers(u); state.hand = handData; syncHandUI();
  }
  function isMarked(id) { const p = getPlatformData(); return Array.isArray(p.markedItemIds) && p.markedItemIds.includes(id); }
  function findOwnerUsername() {
    const p = getPlatformData(), users = getUsers(), targetEmail = (OWNER_EMAIL || p.mainOwnerEmail || "").trim().toLowerCase();
    if (!targetEmail) return null;
    for (const [uname, rec] of Object.entries(users)) {
      if ((rec.contact || "").toLowerCase() === targetEmail || uname === targetEmail.split("@")[0]) return uname;
    }
    return targetEmail.split("@")[0].replace(/[^a-z0-9_]/g, "") || null;
  }

  function syncWalletUI() {
    const u = getCurrentUserRecord(), p = getPlatformData();
    const spendable = u ? u.stickers : 0, earned = u ? u.earnedStickers : 0, pending = u ? u.pendingPayoutCrowns : 0;
    const total = spendable + earned;
    const wb = document.getElementById("wallet-balance"), mwb = document.getElementById("mob-wallet-bal"), wmb = document.getElementById("wallet-modal-bal"), web = document.getElementById("wallet-earned-bal"), wpp = document.getElementById("wallet-pending-payout");
    if (wb) wb.textContent = total; if (mwb) mwb.textContent = total;
    if (wmb) wmb.innerHTML = `${spendable} ${COIN_HTML}`;
    if (web) web.innerHTML = `${earned} ${COIN_HTML}`;
    if (wpp) wpp.innerHTML = `${pending} ${COIN_HTML}`;
    const vEl = document.getElementById("wallet-verify-status");
    if (vEl) vEl.textContent = u && u.verified ? (u.isCreatorPro ? "Verified • PRO" : "Verified") : "Local";
    const banner = document.getElementById("wallet-stage-banner");
    if (banner) {
      banner.className = "judge-box";
      banner.textContent = "RAZORPAY TEST MODE UNLOCKED: Top-Ups, Passes & Cash-Out Requests are open using simulated test payments (zero real money).";
    }
    const tb = document.getElementById("stage-lock-topup-badge"), cb = document.getElementById("stage-lock-cashout-badge");
    if (tb) { tb.hidden = false; tb.textContent = "Test Mode"; }
    if (cb) { cb.hidden = false; cb.textContent = "Test Mode"; }
   const TOPUP_PRODUCTS = {
    100:  { kind: "topup", id: "topup_100",  label: "100 Spendable Crowns",   priceInr: 100, crowns: 100 },
    500:  { kind: "topup", id: "topup_500",  label: "500 Spendable Crowns",   priceInr: 450, crowns: 500 },
    1200: { kind: "topup", id: "topup_1200", label: "1,200 Spendable Crowns", priceInr: 999, crowns: 1200 },
  };
  document.querySelectorAll(".topup-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const amt = parseInt(btn.dataset.topup, 10);
      const prod = TOPUP_PRODUCTS[amt];
      if (prod) openRazorpayTestCheckout(prod);
    });
  });
    ["cashout-submit-btn", "cashout-amount", "cashout-dest", "cashout-clean-chk"].forEach((id) => { const el = document.getElementById(id); if (el) el.disabled = false; });
    const proBtn = document.getElementById("buy-creator-pro-btn");
    if (proBtn && u) {
      proBtn.textContent = u.isCreatorPro ? "Creator Pro Active (20% Tax)" : `Creator Pro (${CREATOR_PRO_COST} Crowns — 20% Tax)`;
      proBtn.disabled = u.isCreatorPro;
    }
    const txList = document.getElementById("platform-tx-list");
    if (txList) { txList.innerHTML = ""; p.transactions.forEach((m) => { const d = document.createElement("div"); d.className = "tx-item"; d.textContent = m; txList.appendChild(d); }); }
  }
    const tb = document.getElementById("stage-lock-topup-badge"), cb = document.getElementById("stage-lock-cashout-badge");
    if (tb) tb.hidden = isUnlocked; if (cb) cb.hidden = isUnlocked;
    document.querySelectorAll(".topup-btn").forEach((b) => (b.disabled = !isUnlocked));
    ["cashout-submit-btn", "cashout-amount", "cashout-dest", "cashout-clean-chk"].forEach((id) => { const el = document.getElementById(id); if (el) el.disabled = !isUnlocked; });
    const proBtn = document.getElementById("buy-creator-pro-btn");
    if (proBtn && u) {
      proBtn.textContent = u.isCreatorPro ? "Creator Pro Active (20% Tax)" : `Creator Pro (${CREATOR_PRO_COST} Crowns — 20% Tax)`;
      proBtn.disabled = u.isCreatorPro;
    }
    const txList = document.getElementById("platform-tx-list");
    if (txList) { txList.innerHTML = ""; p.transactions.forEach((m) => { const d = document.createElement("div"); d.className = "tx-item"; d.textContent = m; txList.appendChild(d); }); }
  }

  function purchaseWithStickers({ price, sellerUsername, itemId, label, isOfficial = false, extraImgObj = null, cat = "designs" }) {
    const users = getUsers(), buyer = ensureUserFields(users[state.user]); if (!buyer) return false;
    const totalAvail = buyer.stickers + buyer.earnedStickers;
    if (price > 0 && totalAvail < price) { alert(`Not enough Crowns! Need ${price} (you have ${totalAvail}).`); const wm = document.getElementById("wallet-modal"); if (wm) wm.hidden = false; return false; }
    const platform = getPlatformData();
    let taxPct = platform.taxPercent ?? 30;
    if (sellerUsername && users[sellerUsername]?.isCreatorPro) taxPct = Math.min(taxPct, 20);
    const taxRate = Math.max(0, Math.min(0.9, taxPct / 100));
    let txLine = "";
    if (price > 0) {
      if (buyer.stickers >= price) buyer.stickers -= price;
      else { const rem = price - buyer.stickers; buyer.stickers = 0; buyer.earnedStickers -= rem; }
      const acc1Share = Math.round(price * taxRate), acc2Share = Math.max(0, price - acc1Share);
      if (isOfficial || !sellerUsername) {
        platform.totalOfficialRevenue += price; platform.acc1Balance += acc1Share; platform.acc2Balance += acc2Share;
        txLine = `@${state.user} bought Official "${label}" (${price})`;
      } else if (sellerUsername === state.user || (buyer.contact && users[sellerUsername]?.contact === buyer.contact)) {
        buyer.stickers += price; txLine = `@${state.user} used own "${label}" (0 Earned)`;
      } else {
        if (!users[sellerUsername]) users[sellerUsername] = ensureUserFields({ hand: null });
        const seller = ensureUserFields(users[sellerUsername]);
        seller.earnedStickers += acc2Share; seller.salesCount += 1; seller.taxPaidTotal += acc1Share;
        if (seller.catEarnings[cat] !== undefined) seller.catEarnings[cat] += acc2Share;
        platform.totalTaxCollected += acc1Share; platform.acc1Balance += acc1Share; platform.acc2Balance += acc2Share;
        txLine = `@${state.user} -> @${sellerUsername} "${label}" (${price} • Earned +${acc2Share}, Tax +${acc1Share})`;
      }
    } else txLine = `@${state.user} claimed free "${label}"`;
    platform.transactions.unshift(txLine);
    if (itemId && !buyer.ownedItems.includes(itemId)) buyer.ownedItems.push(itemId);
    if (extraImgObj && !buyer.ownedImages.some((x) => x.id === extraImgObj.id)) buyer.ownedImages.push(extraImgObj);
    platform.transactions = platform.transactions.slice(0, 35);
    saveUsers(users); savePlatformData(platform);
    pushCommunityActionToCloud("addTransaction", { text: txLine });
    syncWalletUI(); return true;
  }

  document.getElementById("buy-creator-pro-btn")?.addEventListener("click", () => {
    const u = getCurrentUserRecord(); if (!u || u.isCreatorPro) return;
    if (!confirm(`Unlock Creator Pro for ${CREATOR_PRO_COST} Crowns? Lowers tax from 30% to 20%.`)) return;
    if (!purchaseWithStickers({ price: CREATOR_PRO_COST, sellerUsername: null, itemId: null, label: "Creator Pro", isOfficial: true })) return;
    const users = getUsers(); users[state.user].isCreatorPro = true; saveUsers(users); syncWalletUI();
  });

  document.getElementById("cashout-amount")?.addEventListener("input", (e) => {
    const amt = Math.max(0, parseInt(e.target.value || "0", 10)), gross = amt * PAYOUT_RATE_INR, fee = gross * CASHOUT_FEE_PCT;
    const pv = document.getElementById("cashout-preview");
    if (pv) pv.textContent = amt >= MIN_CASHOUT_CROWNS
      ? `${amt} Earned Crowns -> Gross ₹${gross.toFixed(2)} - 2% fee (₹${fee.toFixed(2)}) = Net ₹${(gross - fee).toFixed(2)}`
      : `Minimum cash-out is ${MIN_CASHOUT_CROWNS} Earned Crowns.`;
  });
  document.getElementById("cashout-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const users = getUsers(), u = ensureUserFields(users[state.user]);
    const amt = parseInt(document.getElementById("cashout-amount").value, 10) || 0;
    const dest = document.getElementById("cashout-dest").value.trim();
    if (amt < MIN_CASHOUT_CROWNS) { alert(`Minimum cash-out is ${MIN_CASHOUT_CROWNS} Earned Crowns.`); return; }
    if (u.earnedStickers < amt) { alert(`Only ${u.earnedStickers} Earned Crowns are eligible.`); return; }
    if (!dest) return;
    const net = amt * PAYOUT_RATE_INR * (1 - CASHOUT_FEE_PCT);
    u.earnedStickers -= amt; u.pendingPayoutCrowns += amt;
    const p = getPlatformData();
    p.payoutRequests.unshift({ id: uid("pay_"), username: state.user, crowns: amt, netInr: net.toFixed(2), dest, status: "TEST_PENDING", createdAt: new Date().toLocaleDateString() });
    p.transactions.unshift(`[TEST] @${state.user} requested cash-out: ${amt} Crowns (Net ₹${net.toFixed(2)})`);
    p.transactions = p.transactions.slice(0, 35);
    saveUsers(users); savePlatformData(p); e.target.reset();
    document.getElementById("cashout-preview").textContent = "Test cash-out submitted (no real payout sent).";
    syncWalletUI();
  });
  });

  /* NAVIGATION & MOBILE BOTTOM BAR */
  const appShell = document.getElementById("app-shell");
  const mobileBar = document.getElementById("mobile-bottom-bar");
  const mobileMoreSheet = document.getElementById("mobile-more-sheet");
  const views = {
    login: document.getElementById("login-view"), myspace: document.getElementById("myspace-view"),
    servers: document.getElementById("servers-view"), spaces: document.getElementById("spaces-view"),
    circles: document.getElementById("circles-view"),
    calibrate: document.getElementById("calibrate-view"), measure: document.getElementById("measure-view"),
    studio: document.getElementById("studio-view"), sellers: document.getElementById("sellers-view"),
    ads: document.getElementById("ads-view"), analytics: document.getElementById("analytics-view"),
    owner: document.getElementById("owner-view"),
  };
  const VIEW_TITLES = {
    myspace: "My Space", servers: "Servers", spaces: "Guild Spaces", circles: "Circles",
    calibrate: "Calibrate Hand", measure: "Measure Object", studio: "Object Studio",
    sellers: "Marketplace", ads: "Promote Ad", analytics: "Analytics", owner: "Owner Vault",
  };
  const stepPills = document.querySelectorAll(".step-pill"), handBadge = document.getElementById("hand-badge"), handBadgeVal = document.getElementById("hand-badge-val"), userPill = document.getElementById("user-pill");

  function stopActiveCamera() {
    if (state.activeStream) { state.activeStream.getTracks().forEach((t) => t.stop()); state.activeStream = null; }
    const cb = document.getElementById("cal-cam-box"), mb = document.getElementById("meas-cam-box");
    if (cb) cb.hidden = true; if (mb) mb.hidden = true;
  }

  function syncMobileNavActive(viewName) {
    const primaryViews = ["myspace", "servers", "spaces", "sellers"];
    const effective = (viewName === "calibrate" || viewName === "measure" || viewName === "studio") ? "myspace" : viewName;
    document.querySelectorAll(".mob-nav-btn[data-view]").forEach((btn) => btn.classList.toggle("active", btn.dataset.view === effective));
    const moreBtn = document.getElementById("mob-more-btn");
    if (moreBtn) moreBtn.classList.toggle("active", !primaryViews.includes(effective) && effective !== "login");
  }

  function showView(viewName) {
    if (viewName === "newsstand") {
      showView("sellers");
      document.querySelector('[data-market-part="press"]')?.click();
      stepPills.forEach((p) => p.classList.toggle("active", p.dataset.view === "newsstand"));
      const tt = document.getElementById("topbar-title"); if (tt) tt.textContent = "Newsstand";
      syncMobileNavActive("newsstand"); return;
    }
    stopActiveCamera(); state.currentView = viewName;
    const isLogin = viewName === "login";
    if (views.login) { views.login.hidden = !isLogin; views.login.classList.toggle("active", isLogin); }
    if (appShell) appShell.hidden = isLogin;
    if (mobileBar) mobileBar.hidden = isLogin;
    if (mobileMoreSheet) mobileMoreSheet.hidden = true;

    ["myspace", "servers", "spaces", "circles", "calibrate", "measure", "studio", "sellers", "ads", "analytics", "owner"].forEach((k) => {
      if (!views[k]) return; const a = k === viewName; views[k].hidden = !a; views[k].classList.toggle("active", a);
    });
    const titleEl = document.getElementById("topbar-title"); if (titleEl) titleEl.textContent = VIEW_TITLES[viewName] || "stickore";
    const searchWrap = document.getElementById("tool-search-wrap"); if (searchWrap) searchWrap.hidden = viewName !== "myspace";
    const isHS = viewName === "calibrate" || viewName === "measure" || viewName === "studio";
    const hsNav = document.getElementById("handscale-subnav"); if (hsNav) hsNav.hidden = !isHS;

    stepPills.forEach((pill) => { const v = pill.dataset.view; pill.classList.toggle("active", v === viewName || (isHS && v === "myspace")); });
    syncMobileNavActive(viewName);
    document.querySelectorAll("[data-hs-step]").forEach((btn) => {
      const s = btn.dataset.hsStep; btn.classList.toggle("active", s === viewName);
      if (s === "measure") btn.disabled = !state.hand;
      if (s === "studio") btn.disabled = !state.meas.objDims;
    });

    if (viewName === "myspace" && typeof window.renderToolsGrid === "function") window.renderToolsGrid();
    if (viewName === "servers" && typeof window.onServersViewOpen === "function") window.onServersViewOpen();
    if (viewName === "spaces" && typeof window.onSpacesViewOpen === "function") window.onSpacesViewOpen();
    if (viewName === "circles" && typeof window.onCirclesViewOpen === "function") window.onCirclesViewOpen();
    if (viewName === "calibrate") renderCalCanvas();
    if (viewName === "measure") renderMeasCanvas();
    if (viewName === "studio") { syncStudioHeader(); renderElementsGrid(); renderOwnedCollection(); }
    if (viewName === "sellers") { syncCreditsUI(); renderMarketGrid(); renderPacksGrid(); renderPackPicker(); renderAIList(); }
    if (viewName === "ads") renderAdsStudio();
    if (viewName === "owner") refreshOwnerView();
    if (typeof window.onHubViewChange === "function") window.onHubViewChange(viewName);
  }
  document.getElementById("back-myspace-btn")?.addEventListener("click", () => showView("myspace"));
  document.querySelectorAll("[data-hs-step]").forEach((btn) => btn.addEventListener("click", () => { if (!btn.disabled) showView(btn.dataset.hsStep); }));

  document.querySelectorAll(".mob-nav-btn[data-view], .mob-sheet-nav[data-view]").forEach((btn) => btn.addEventListener("click", () => showView(btn.dataset.view)));
  document.getElementById("mob-more-btn")?.addEventListener("click", () => { if (mobileMoreSheet) mobileMoreSheet.hidden = false; });
  document.getElementById("close-more-sheet")?.addEventListener("click", () => { if (mobileMoreSheet) mobileMoreSheet.hidden = true; });
  mobileMoreSheet?.addEventListener("click", (e) => { if (e.target === mobileMoreSheet) mobileMoreSheet.hidden = true; });
  document.getElementById("mob-wallet-btn")?.addEventListener("click", () => { if (mobileMoreSheet) mobileMoreSheet.hidden = true; syncWalletUI(); if (walletModal) walletModal.hidden = false; });
  document.getElementById("mob-profile-btn")?.addEventListener("click", () => { if (mobileMoreSheet) mobileMoreSheet.hidden = true; openPersonaModal(); });
  document.getElementById("mob-logout-btn")?.addEventListener("click", () => { if (mobileMoreSheet) mobileMoreSheet.hidden = true; logoutClean(); });

  function formatHandSummary(h) { return !h ? "--" : h.widthCm > 0.5 ? `${h.widthCm.toFixed(1)} × ${h.heightCm.toFixed(1)} cm` : `${h.heightCm.toFixed(1)} cm`; }
  function syncHandUI() {
    if (state.hand) { if (handBadge) handBadge.hidden = false; const t = formatHandSummary(state.hand); if (handBadgeVal) handBadgeVal.textContent = t; const hr = document.getElementById("measure-hand-ref"); if (hr) hr.textContent = t; }
    else { if (handBadge) handBadge.hidden = true; const hr = document.getElementById("measure-hand-ref"); if (hr) hr.textContent = "--"; }
    document.querySelectorAll("[data-hs-step]").forEach((btn) => { if (btn.dataset.hsStep === "measure") btn.disabled = !state.hand; if (btn.dataset.hsStep === "studio") btn.disabled = !state.meas.objDims; });
  }

  /* 1. REAL LOGIN: WORKING GOOGLE BUTTON ONLY + SINGLE EMAIL-OR-PHONE INPUT */
  function decodeGoogleJwt(token) {
    const b = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(decodeURIComponent(atob(b).split("").map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2)).join("")));
  }
  async function handleGoogleCredentialResponse(response) {
    const hint = document.getElementById("login-hint");
    if (hint) { hint.textContent = "Verifying Google account..."; hint.style.color = "#9ca3af"; }
    try {
      let email = "", verified = false, sessionToken = "";
      if (!isLocalhost()) {
        const res = await fetch("/api/google-auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ credential: response.credential }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok || !data.sessionToken) { if (hint) { hint.textContent = data.error || "Google verification failed."; hint.style.color = "#ff453a"; } return; }
        email = data.email; verified = true; sessionToken = data.sessionToken;
      } else {
        const p = decodeGoogleJwt(response.credential);
        if (!p || !p.email || !p.email_verified) { if (hint) { hint.textContent = "Google email not verified."; hint.style.color = "#ff453a"; } return; }
        email = p.email.toLowerCase(); verified = true; sessionToken = "LOCAL_SESSION";
      }
      const username = email.split("@")[0].replace(/[^a-z0-9_]/g, "") || "google_user", users = getUsers();
      if (!users[username]) users[username] = ensureUserFields({ provider: "google", contact: email, verified, hand: null });
      else { ensureUserFields(users[username]); users[username].verified = verified; users[username].contact = email; users[username].provider = "google"; }
      storeSet(STORAGE_SESSION_TOKEN_KEY, sessionToken); state.sessionToken = sessionToken; saveUsers(users);
      if (hint) hint.textContent = ""; await loginSuccess(username);
    } catch (err) { if (hint) { hint.textContent = "Google sign-in failed: " + err.message; hint.style.color = "#ff453a"; } }
  }

  async function initGoogleSignIn(tries = 0) {
    if (!GOOGLE_CLIENT_ID && tries === 0 && !isLocalhost()) {
      try { const res = await fetch("/api/google-auth"); const cfg = await res.json().catch(() => ({})); if (cfg?.googleClientId) GOOGLE_CLIENT_ID = cfg.googleClientId; } catch {}
    }
    if (!GOOGLE_CLIENT_ID) return;
    if (window.google?.accounts?.id) {
      try {
        google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: handleGoogleCredentialResponse });
        const btnWrap = document.getElementById("google-gsi-btn"), outer = document.getElementById("google-auth-wrap"), div = document.getElementById("login-or-divider");
        if (btnWrap) {
          google.accounts.id.renderButton(btnWrap, { theme: "outline", size: "large", shape: "pill", width: 340, text: "continue_with" });
          if (outer) outer.hidden = false; if (div) div.hidden = false;
        }
      } catch {}
    } else if (tries < 15) setTimeout(() => initGoogleSignIn(tries + 1), 300);
  }

  function setLoginFormsHidden(hide) {
    const gWrap = document.getElementById("google-auth-wrap"), od = document.getElementById("login-or-divider"), lf = document.getElementById("login-form"), ov = document.getElementById("otp-verify-box");
    if (hide) { if (gWrap) gWrap.hidden = true; if (od) od.hidden = true; }
    else {
      const hasGoogle = Boolean(GOOGLE_CLIENT_ID && document.getElementById("google-gsi-btn")?.children.length);
      if (gWrap) gWrap.hidden = !hasGoogle; if (od) od.hidden = !hasGoogle;
    }
    if (lf) lf.hidden = hide; if (ov) ov.hidden = !hide;
  }

  function resetOtpBox() { clearInterval(_otpTimerInterval); _pendingOtp = null; _challengeToken = null; const i = document.getElementById("otp-input"); if (i) i.value = ""; setLoginFormsHidden(false); }

  async function startServerOtpChallenge({ channel = "email", username, provider, contact }) {
    const hint = document.getElementById("login-hint");
    if (hint) { hint.textContent = `Sending 6-digit ${channel === "phone" ? "SMS" : "email"} code to ${contact}...`; hint.style.color = "#9ca3af"; }
    try {
      const res = await fetch("/api/send-otp", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel, contact, email: channel === "email" ? contact : undefined, phone: channel === "phone" ? contact : undefined }),
      });
      const rawText = await res.text();
      let data = {};
      try { data = JSON.parse(rawText); } catch {}
      if (res.ok && data.ok && data.challengeToken) {
        _challengeToken = data.challengeToken; _pendingOtp = { channel, username, provider, contact, devCode: null };
        openOtpVerifyBox(contact, channel, null); return;
      }
      if (isLocalhost() && (res.status === 404 || res.status === 405)) {
        const devCode = String(Math.floor(100000 + Math.random() * 900000));
        _challengeToken = "LOCAL_DEV"; _pendingOtp = { channel, username, provider, contact, devCode };
        openOtpVerifyBox(contact, channel, devCode); return;
      }
      if (hint) { hint.textContent = data.error || `HTTP ${res.status}: ${rawText.slice(0, 120) || "No response from /api/send-otp"}`; hint.style.color = "#ff453a"; }
    } catch (err) {
      if (isLocalhost()) {
        const devCode = String(Math.floor(100000 + Math.random() * 900000));
        _challengeToken = "LOCAL_DEV"; _pendingOtp = { channel, username, provider, contact, devCode };
        openOtpVerifyBox(contact, channel, devCode); return;
      }
      if (hint) { hint.textContent = "Network error: " + err.message; hint.style.color = "#ff453a"; }
    }
  }

  function openOtpVerifyBox(contact, channel, devCode) {
    const hint = document.getElementById("login-hint");
    setLoginFormsHidden(true);
    const t = document.getElementById("otp-box-title"), m = document.getElementById("otp-sent-msg"), oi = document.getElementById("otp-input");
    if (t) t.innerHTML = `${uiIcon("lock")} Enter 6-digit code`;
    if (m) m.textContent = channel === "phone" ? `Code sent via SMS to ${contact}.` : `Code sent to ${contact}. Check your inbox.`;
    if (oi) oi.value = "";
    if (hint) {
      if (devCode) { hint.textContent = `Localhost Test Mode — Your 6-digit OTP is: ${devCode}`; hint.style.color = "#ffd60a"; }
      else hint.textContent = "";
    }
    let sec = 60; const rb = document.getElementById("otp-resend-btn");
    if (rb) { rb.disabled = true; rb.innerHTML = `Resend (<span id="otp-timer">${sec}</span>s)`; }
    clearInterval(_otpTimerInterval);
    _otpTimerInterval = setInterval(() => {
      sec--; const tm = document.getElementById("otp-timer"); if (tm) tm.textContent = sec;
      if (sec <= 0) { clearInterval(_otpTimerInterval); if (rb) { rb.disabled = false; rb.textContent = "Resend"; } }
    }, 1000);
  }

  document.getElementById("otp-resend-btn")?.addEventListener("click", () => { if (_pendingOtp) startServerOtpChallenge(_pendingOtp); });
  document.getElementById("otp-back-btn")?.addEventListener("click", () => resetOtpBox());
  document.getElementById("otp-verify-box")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const hint = document.getElementById("login-hint"), entered = document.getElementById("otp-input").value.trim();
    if (!_pendingOtp || !_challengeToken) return;
    try {
      let sessionToken = "";
      if (_challengeToken === "LOCAL_DEV" && isLocalhost()) {
        if (entered !== _pendingOtp.devCode) { if (hint) { hint.textContent = `Incorrect OTP. Local test code is ${_pendingOtp.devCode}.`; hint.style.color = "#ff453a"; } return; }
        sessionToken = "LOCAL_SESSION";
      } else {
        const res = await fetch("/api/verify-otp", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            channel: _pendingOtp.channel, contact: _pendingOtp.contact,
            email: _pendingOtp.channel === "email" ? _pendingOtp.contact : undefined,
            phone: _pendingOtp.channel === "phone" ? _pendingOtp.contact : undefined,
            code: entered, challengeToken: _challengeToken,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok || !data.sessionToken) { if (hint) { hint.textContent = data.error || "Incorrect 6-digit code."; hint.style.color = "#ff453a"; } return; }
        sessionToken = data.sessionToken;
      }
      const users = getUsers(), uname = _pendingOtp.username, existing = users[uname];
      users[uname] = ensureUserFields({
        ...(existing || {}), provider: _pendingOtp.provider, contact: _pendingOtp.contact,
        phone: _pendingOtp.channel === "phone" ? _pendingOtp.contact : (existing?.phone || ""),
        verified: true, hand: existing?.hand || null,
      });
      storeSet(STORAGE_SESSION_TOKEN_KEY, sessionToken); state.sessionToken = sessionToken; saveUsers(users);
      clearInterval(_otpTimerInterval); _pendingOtp = null; _challengeToken = null;
      if (hint) hint.textContent = ""; setLoginFormsHidden(false); await loginSuccess(uname);
    } catch (err) { if (hint) { hint.textContent = "Verification failed: " + err.message; hint.style.color = "#ff453a"; } }
  });

  function readSingleLoginInput() {
    const raw = (document.getElementById("login-contact")?.value || "").trim();
    const dn = (document.getElementById("login-name")?.value || "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
    if (!raw) return { error: "Enter your email address or phone number." };
    if (raw.includes("@")) {
      const email = raw.toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." };
      const existingKey = Object.keys(getUsers()).find((k) => (getUsers()[k].contact || "").toLowerCase() === email);
      return { channel: "email", contact: email, username: dn || existingKey || email.split("@")[0].replace(/[^a-z0-9_]/g, "") || "user" };
    }
    const cleanedPhone = raw.replace(/[\s\-().]/g, "");
    if (!/^\+[1-9]\d{6,14}$/.test(cleanedPhone)) return { error: "For phone login, include country code (e.g. +919876543210)." };
    const existingKey = Object.keys(getUsers()).find((k) => getUsers()[k].contact === cleanedPhone || getUsers()[k].phone === cleanedPhone);
    return { channel: "phone", contact: cleanedPhone, username: dn || existingKey || `u_${cleanedPhone.replace(/\D/g, "").slice(-6)}` };
  }

  document.getElementById("login-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const hint = document.getElementById("login-hint"), parsed = readSingleLoginInput();
    if (parsed.error) { if (hint) { hint.textContent = parsed.error; hint.style.color = "#ff453a"; } return; }
    startServerOtpChallenge({ channel: parsed.channel, username: parsed.username, provider: parsed.channel, contact: parsed.contact });
  });

  function syncProfileBadgeUI() {
    const u = getCurrentUserRecord(), lbl = document.getElementById("sidebar-persona-label");
    if (!lbl || !u) return;
    if (u.personaRoles && u.personaRoles.length > 0) {
      const first = PERSONA_ROLES.find((r) => r.id === u.personaRoles[0]);
      const extra = u.personaRoles.length > 1 ? ` +${u.personaRoles.length - 1}` : "";
      lbl.innerHTML = `${uiIcon(first ? first.icon : "user")} ${escHtml(first ? first.label.split("/")[0].trim() : "Persona")}${escHtml(extra)}`;
    } else lbl.innerHTML = `${uiIcon("user")} Set Persona`;
  }

  async function loginSuccess(username) {
    if (!isLocalhost() && !isClientTokenFresh(state.sessionToken)) { logoutClean("Session expired. Please sign in again."); return; }
    const syncRes = await syncFromCloud();
    if (syncRes?.unauthorized) { logoutClean("Session expired. Please sign in again."); return; }
    const users = getUsers(); let finalUsername = username;
    if (!users[finalUsername]) users[finalUsername] = ensureUserFields({ verified: true });
    const u = ensureUserFields(users[finalUsername]); saveUsers(users);
    state.user = finalUsername;
    state.email = (u.contact && u.contact.includes("@") ? u.contact : "").toLowerCase();
    state.phone = u.phone || (u.contact && u.contact.startsWith("+") ? u.contact : "");
    state.verified = !!u.verified; state.hand = u.hand || null; _ownerUnlocked = false; _ownerToken = null;
    storeSet(STORAGE_SESSION_KEY, finalUsername);
    if (userPill) userPill.textContent = `@${finalUsername}${u.verified ? " ✓" : ""}`;
    syncHandUI(); syncWalletUI(); syncOwnerNavVisibility(); syncProfileBadgeUI(); syncCreditsUI();
    showView("myspace");
    setTimeout(checkAndShowTargetedAd, 450);
  }

  function logoutClean(msg = "") {
    stopActiveCamera(); storeRemove(STORAGE_SESSION_KEY); storeRemove(STORAGE_SESSION_TOKEN_KEY);
    state.user = null; state.email = ""; state.phone = ""; state.verified = false; state.sessionToken = ""; state.hand = null;
    state.serverHasMembership = false; state.serverDailyCredits = null;
    _ownerUnlocked = false; _ownerToken = null; resetOtpBox(); showView("login");
    const hint = document.getElementById("login-hint");
    if (hint && msg) { hint.textContent = msg; hint.style.color = "#ffd60a"; }
  }

  document.getElementById("logout-btn")?.addEventListener("click", () => logoutClean());
  document.getElementById("delete-hand-btn")?.addEventListener("click", () => {
    if (!confirm("Delete saved hand dimensions?")) return;
    saveUserHand(null); state.cal.penLines = []; state.cal.handLines = [];
    const cr = document.getElementById("cal-result"); if (cr) cr.hidden = true;
    updateCalStatuses(); showView("calibrate");
  });
  stepPills.forEach((pill) => pill.addEventListener("click", () => { if (!pill.disabled) showView(pill.dataset.view); }));

  /* MODALS: COPYRIGHT, REFUND POLICY, SUPPORT, PLANS & RAZORPAY TEST MODE */
  function openCopyrightModal() { const m = document.getElementById("copyright-rules-modal"); if (m) m.hidden = false; }
  function closeCopyrightModal() { const m = document.getElementById("copyright-rules-modal"); if (m) m.hidden = true; }
  document.getElementById("open-copyright-rules-btn")?.addEventListener("click", openCopyrightModal);
  document.querySelectorAll(".open-rules-link").forEach((b) => b.addEventListener("click", openCopyrightModal));
  document.getElementById("close-copyright-modal")?.addEventListener("click", closeCopyrightModal);
  document.getElementById("ack-copyright-modal")?.addEventListener("click", closeCopyrightModal);

  function openRefundModal() { const m = document.getElementById("refund-policy-modal"); if (m) m.hidden = false; }
  function closeRefundModal() { const m = document.getElementById("refund-policy-modal"); if (m) m.hidden = true; }
  document.querySelectorAll(".open-refund-link").forEach((b) => b.addEventListener("click", openRefundModal));
  document.getElementById("close-refund-modal")?.addEventListener("click", closeRefundModal);
  document.getElementById("ack-refund-modal")?.addEventListener("click", closeRefundModal);
  document.getElementById("footer-support-btn")?.addEventListener("click", openRefundModal);

  function hasActiveMembership() {
    if (state.serverHasMembership) return true;
    const u = getCurrentUserRecord();
    if (u?.membership?.active && (!u.membership.expiresAt || Date.now() < u.membership.expiresAt)) return true;
    const p = getPlatformData();
    return Array.isArray(p.myCircles) && p.myCircles.some((c) => c.members && c.members.length > 0);
  }

  function getDailyCreditsInfo() {
    const member = hasActiveMembership(), limit = member ? 100 : FREE_DAILY_CREDITS, today = istTodayKey();
    if (state.serverDailyCredits && state.serverDailyCredits.date === today) {
      const used = Math.max(0, Number(state.serverDailyCredits.used) || 0);
      return { date: today, used, limit, remaining: Math.max(0, limit - used), member };
    }
    const u = getCurrentUserRecord();
    const cur = u?.dailyCredits && u.dailyCredits.date === today ? u.dailyCredits : { date: today, used: 0 };
    const used = Math.max(0, Number(cur.used) || 0);
    return { date: today, used, limit, remaining: Math.max(0, limit - used), member };
  }

  function syncCreditsUI() {
    const info = getDailyCreditsInfo();
    const btn = document.getElementById("credits-pill-btn"), txt = document.getElementById("credits-pill-txt");
    if (txt) txt.textContent = `${info.remaining}/${info.limit} credits`;
    if (btn) btn.classList.toggle("member", info.member);
    const gate = document.getElementById("seller-gate-banner");
    if (gate) gate.hidden = info.member;
    const st = document.getElementById("plans-status-line");
    if (st) st.textContent = info.member
      ? `Seller Pass Active • ${info.remaining}/${info.limit} daily credits remaining (resets midnight IST).`
      : `Free Tier • ${info.remaining}/${info.limit} daily credits remaining. Get a Solo or shared Group Pass to unlock selling & 100 credits/day.`;
  }

  async function consumeDailyCredits(amount = 1, reason = "action") {
    const amt = Math.max(1, parseInt(amount, 10) || 1);
    if (!isLocalhost() && state.sessionToken) {
      try {
        const res = await fetch("/api/store?scope=community", {
          method: "POST", headers: authHeaders(false),
          body: JSON.stringify({ action: "consumeCredits", payload: { amount: amt, reason } }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 429) { alert(data.error || "Out of daily credits! Resets midnight IST or get a Pass."); openPlansModal(); return false; }
        if (res.ok && data.ok && data.dailyCredits) { state.serverDailyCredits = data.dailyCredits; syncCreditsUI(); return true; }
      } catch {}
    }
    const info = getDailyCreditsInfo();
    if (info.remaining < amt) { alert(`Not enough daily credits (${info.remaining}/${info.limit} left) for "${reason}". Resets midnight IST or upgrade to a Pass.`); openPlansModal(); return false; }
    const users = getUsers(), u = ensureUserFields(users[state.user]);
    u.dailyCredits = { date: info.date, used: info.used + amt };
    saveUsers(users); state.serverDailyCredits = u.dailyCredits; syncCreditsUI(); return true;
  }

  function requireSellerMembership() {
    if (hasActiveMembership()) return true;
    alert("A Seller Pass (Solo or shared Group Pass) is required to sell paid items on Marketplace. Creating in Guild Spaces stays free!");
    openPlansModal(); return false;
  }

  function renderPlansGrid() {
    const grid = document.getElementById("plans-cards-grid"); if (!grid) return; grid.innerHTML = "";
    const curU = getCurrentUserRecord(), curTier = curU?.membership?.active ? curU.membership.tierId : "";
    PLAN_TIERS.forEach((tier) => {
      const card = document.createElement("div"); card.className = "plan-card" + (tier.featured ? " featured" : "");
      card.innerHTML = `
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;"><strong>${escHtml(tier.name)}</strong><span class="official-badge">${tier.seats} seat${tier.seats > 1 ? "s" : ""}</span></div>
          <div class="plan-price" style="margin-top:8px;">₹${tier.priceInr}<small class="muted" style="font-size:0.75rem;font-weight:500;">/mo</small></div>
          <div class="plan-per-seat">${escHtml(tier.perSeat)}</div>
          <p class="muted small" style="margin-top:6px;">${escHtml(tier.desc)}</p>
        </div>`;
      const btn = document.createElement("button"); btn.type = "button";
      btn.className = "btn btn-full " + (tier.featured ? "btn-primary" : "btn-secondary");
      btn.textContent = curTier === tier.id ? "Active Plan" : `Choose ${tier.name}`;
      btn.disabled = curTier === tier.id;
      btn.addEventListener("click", () => openRazorpayTestCheckout(tier));
      card.appendChild(btn); grid.appendChild(card);
    });
  }

  function openPlansModal() { syncCreditsUI(); renderPlansGrid(); const m = document.getElementById("plans-modal"); if (m) m.hidden = false; }

 let _activeRzpOrderData = null;

  async function openRazorpayTestCheckout(product) {
    _activeRzpTier = product;
    _activeRzpOrderData = null;
    const pm = document.getElementById("plans-modal"); if (pm) pm.hidden = true;
    const wm = document.getElementById("wallet-modal"); if (wm) wm.hidden = true;

    const isTopup = product.kind === "topup";
    document.getElementById("rzp-plan-title").textContent = isTopup
      ? product.label
      : `${product.name} Pass (${product.seats} seat${product.seats > 1 ? "s" : ""})`;
    document.getElementById("rzp-plan-amount").textContent = isTopup ? `₹${product.priceInr}` : `₹${product.priceInr} / mo`;
    document.getElementById("rzp-accept-policy").checked = false;
    document.getElementById("rzp-pay-crowns-btn").hidden = isTopup;

    const infoBox = document.getElementById("rzp-order-info");
    infoBox.textContent = "Creating Razorpay Test-Mode order...";
    document.getElementById("razorpay-test-modal").hidden = false;

    try {
      const res = await fetch("/api/razorpay-order?action=create", {
        method: "POST",
        headers: authHeaders(false),
        body: JSON.stringify({ productId: product.id, tierId: product.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        _activeRzpOrderData = data;
        infoBox.textContent = data.mode === "razorpay-test"
          ? `Razorpay Test Order Ready\nOrder ID: ${data.orderId}\nAmount: ₹${product.priceInr} (No real money charged)`
          : `Simulated Test Mode Ready\nItem: ${product.name || product.label}\nAdd rzp_test_ keys in Cloudflare to open Razorpay's official popup.`;
      } else {
        infoBox.textContent = data.error || "Simulated Test Mode active (no real money charged).";
      }
    } catch {
      infoBox.textContent = "Local Test Mode — zero real money charged.";
    }
  }

  function fulfillTestPurchase(product, viaLabel) {
    const users = getUsers(), u = ensureUserFields(users[state.user]);
    const p = getPlatformData();
    if (product.kind === "topup") {
      u.stickers += product.crowns;
      p.transactions.unshift(`[TEST] @${state.user} topped up +${product.crowns} Crowns (${viaLabel})`);
      saveUsers(users); savePlatformData(p); syncWalletUI();
      document.getElementById("razorpay-test-modal").hidden = true;
      alert(`+${product.crowns} Crowns added (${viaLabel})!`);
      return;
    }
    u.membership = { active: true, tierId: product.id, mode: viaLabel.toLowerCase().includes("razorpay") ? "razorpay-test" : "sandbox", expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000 };
    saveUsers(users);
    state.serverHasMembership = true;
    p.transactions.unshift(`[TEST] @${state.user} activated ${product.name} Pass (${viaLabel} • ${product.seats} seats)`);
    savePlatformData(p);
    document.getElementById("razorpay-test-modal").hidden = true;
    syncWalletUI(); syncCreditsUI();
    alert(`${product.name} Pass activated (${viaLabel})! Selling & 100 daily credits unlocked.`);
  }

  function launchRazorpayPopup(product) {
    if (!_activeRzpOrderData || _activeRzpOrderData.mode !== "razorpay-test" || typeof window.Razorpay !== "function") {
      fulfillTestPurchase(product, "Simulated Test Mode");
      return;
    }
    const rzp = new window.Razorpay({
      key: _activeRzpOrderData.keyId,
      amount: _activeRzpOrderData.amountPaise,
      currency: _activeRzpOrderData.currency || "INR",
      name: "stickore (TEST MODE)",
      description: product.label || `${product.name} Pass`,
      order_id: _activeRzpOrderData.orderId,
      prefill: { email: _activeRzpOrderData.prefillEmail || state.email || "", contact: _activeRzpOrderData.prefillContact || state.phone || "" },
      theme: { color: "#0a84ff" },
      handler: async function (resp) {
        try {
          const vRes = await fetch("/api/razorpay-order?action=verify", {
            method: "POST",
            headers: authHeaders(false),
            body: JSON.stringify({ ...resp, productId: product.id }),
          });
          const vData = await vRes.json().catch(() => ({}));
          if (!vRes.ok || !vData.ok) { alert(vData.error || "Test payment verification failed."); return; }
          fulfillTestPurchase(product, `Razorpay Test (${resp.razorpay_payment_id})`);
        } catch (err) { alert("Verification error: " + err.message); }
      },
    });
    rzp.on("payment.failed", function (resp) {
      alert("Test payment failed: " + (resp.error?.description || "Declined"));
    });
    rzp.open();
  }

  document.getElementById("rzp-pay-crowns-btn")?.addEventListener("click", () => {
    if (!_activeRzpTier || _activeRzpTier.kind === "topup") return;
    if (!document.getElementById("rzp-accept-policy").checked) { alert("Accept the No-Refund Policy checkbox first."); return; }
    if (!purchaseWithStickers({ price: _activeRzpTier.crownPrice, sellerUsername: null, itemId: `pass_${_activeRzpTier.id}`, label: `${_activeRzpTier.name} Pass`, isOfficial: true })) return;
    fulfillTestPurchase(_activeRzpTier, "Sandbox Crowns");
  });

  document.getElementById("rzp-sim-pay-btn")?.addEventListener("click", () => {
    if (!_activeRzpTier) return;
    if (!document.getElementById("rzp-accept-policy").checked) { alert("Accept the No-Refund Policy checkbox first."); return; }
    launchRazorpayPopup(_activeRzpTier);
  });

  document.getElementById("close-rzp-modal")?.addEventListener("click", () => { document.getElementById("razorpay-test-modal").hidden = true; });
  document.getElementById("credits-pill-btn")?.addEventListener("click", openPlansModal);
  document.getElementById("seller-gate-upgrade-btn")?.addEventListener("click", openPlansModal);
  document.getElementById("wallet-open-plans-btn")?.addEventListener("click", () => { if (walletModal) walletModal.hidden = true; openPlansModal(); });
  document.getElementById("mob-plans-btn")?.addEventListener("click", () => { if (mobileMoreSheet) mobileMoreSheet.hidden = true; openPlansModal(); });
  document.querySelectorAll(".open-plans-link").forEach((b) => b.addEventListener("click", openPlansModal));

  /* PERSONA MODAL (Opened manually, never forced on login) */
  function renderChipGrid(containerId, items, selectedArr, labelKey = "label") {
    const box = document.getElementById(containerId); if (!box) return; box.innerHTML = "";
    items.forEach((it) => {
      const chip = document.createElement("button"); chip.type = "button";
      chip.className = "pick-chip" + (selectedArr.includes(it.id) ? " selected" : "");
      chip.innerHTML = `${it.icon ? uiIcon(it.icon) + " " : ""}${escHtml(it[labelKey])}`;
      chip.addEventListener("click", () => { const idx = selectedArr.indexOf(it.id); if (idx >= 0) selectedArr.splice(idx, 1); else selectedArr.push(it.id); chip.classList.toggle("selected", selectedArr.includes(it.id)); });
      box.appendChild(chip);
    });
  }
  function openPersonaModal() {
    const u = getCurrentUserRecord(), modal = document.getElementById("persona-modal"); if (!u || !modal) return;
    _selectedPersonaRoles = [...(u.personaRoles || [])]; _selectedPersonaGuilds = [...(u.guildTags || [])];
    renderChipGrid("persona-roles-grid", PERSONA_ROLES, _selectedPersonaRoles, "label");
    renderChipGrid("persona-guilds-grid", ALL_GUILDS, _selectedPersonaGuilds, "name");
    const exp = document.getElementById("persona-exp"), bio = document.getElementById("persona-bio");
    if (exp) exp.value = u.expLevel || "beginner"; if (bio) bio.value = u.bio || "";
    modal.hidden = false;
  }
  document.getElementById("edit-profile-btn")?.addEventListener("click", openPersonaModal);
  document.getElementById("close-persona-modal")?.addEventListener("click", () => { const pm = document.getElementById("persona-modal"); if (pm) pm.hidden = true; });
  document.getElementById("persona-form")?.addEventListener("submit", (e) => {
    e.preventDefault(); if (_selectedPersonaRoles.length === 0) { alert("Select at least 1 role."); return; }
    const users = getUsers(), u = ensureUserFields(users[state.user]);
    u.personaRoles = [..._selectedPersonaRoles]; u.guildTags = [..._selectedPersonaGuilds];
    u.expLevel = document.getElementById("persona-exp")?.value || "beginner";
    u.bio = document.getElementById("persona-bio")?.value.trim() || ""; u.profileCompleted = true;
    saveUsers(users); syncProfileBadgeUI(); const pm = document.getElementById("persona-modal"); if (pm) pm.hidden = true;
  });

  /* TARGETED ADS */
  function updateAdTargetSummary() {
    const el = document.getElementById("ad-target-summary"); if (!el) return;
    const pNames = _adTargetPersonas.map((id) => escHtml(PERSONA_ROLES.find((r) => r.id === id)?.label || id));
    const gNames = _adTargetGuilds.map((id) => escHtml(ALL_GUILDS.find((g) => g.id === id)?.name || id));
    const exp = escHtml(document.getElementById("ad-target-exp")?.value || "any");
    const [price, maxImp] = (document.getElementById("ad-tier-select")?.value || "75|100").split("|");
    el.innerHTML = `<strong>Target:</strong> ${pNames.length ? pNames.join(", ") : "All Personas"} • ${gNames.length ? gNames.join(", ") : "All Guilds"} • Exp: ${exp.toUpperCase()}<br/><strong>${escHtml(price)} Crowns</strong> go directly to Owner (up to ${escHtml(maxImp)} unique pop-ups).`;
  }
  function renderAdsStudio() {
    const pBox = document.getElementById("ad-target-personas"), gBox = document.getElementById("ad-target-guilds");
    if (pBox) { renderChipGrid("ad-target-personas", PERSONA_ROLES, _adTargetPersonas, "label"); pBox.querySelectorAll(".pick-chip").forEach((c) => c.addEventListener("click", updateAdTargetSummary)); }
    if (gBox) { renderChipGrid("ad-target-guilds", ALL_GUILDS, _adTargetGuilds, "name"); gBox.querySelectorAll(".pick-chip").forEach((c) => c.addEventListener("click", updateAdTargetSummary)); }
    updateAdTargetSummary();
    const p = getPlatformData(), myBox = document.getElementById("my-ads-list"), allBox = document.getElementById("all-ads-list");
    if (!myBox || !allBox) return;
    const myAds = p.ads.filter((a) => a.creator === state.user);
    myBox.innerHTML = myAds.length ? "" : `<div class="muted small">You haven't launched a targeted ad yet.</div>`;
    myAds.forEach((ad) => myBox.appendChild(buildAdListCard(ad, true)));
    const activeAds = p.ads.filter((a) => a.status === "active");
    allBox.innerHTML = activeAds.length ? "" : `<div class="muted small">No active campaigns yet.</div>`;
    activeAds.forEach((ad) => allBox.appendChild(buildAdListCard(ad, false)));
  }
  function buildAdListCard(ad, isMine) {
    const card = document.createElement("div"); card.className = "hub-card";
    const pTags = ad.targetPersonas?.length ? ad.targetPersonas.map((id) => PERSONA_ROLES.find((r) => r.id === id)?.label.split("/")[0].trim() || id).join(", ") : "All Roles";
    const gTags = ad.targetGuilds?.length ? ad.targetGuilds.map((id) => ALL_GUILDS.find((g) => g.id === id)?.name.split(" ")[0] || id).join(", ") : "All Guilds";
    const safeImg = safeImgUrl(ad.imgSrc);
    card.innerHTML = `<div class="hub-card-top"><span class="tier-badge tier-Rare">${escHtml(ad.status).toUpperCase()}</span><span class="price-badge owned">${Number(ad.impressions) || 0}/${Number(ad.maxImpressions) || 0} Views • ${Number(ad.clicks) || 0} Clicks</span></div>${safeImg ? `<img src="${escHtml(safeImg)}" style="width:100%;max-height:110px;object-fit:cover;border-radius:10px;"/>` : ""}<strong>${escHtml(ad.title)}</strong><small class="muted">By @${escHtml(ad.creator)} • Paid ${Number(ad.pricePaid) || 0} Crowns to Owner</small><div class="muted small">Target: ${escHtml(pTags)} • ${escHtml(gTags)}</div><p class="muted small">${escHtml(ad.body)}</p>`;
    if (isMine) { const btn = document.createElement("button"); btn.type = "button"; btn.className = "btn btn-mini active"; btn.textContent = "Preview Pop-Up"; btn.addEventListener("click", () => showTargetedAdPopup(ad, true)); card.appendChild(btn); }
    return card;
  }
  document.getElementById("ad-target-exp")?.addEventListener("change", updateAdTargetSummary);
  document.getElementById("ad-tier-select")?.addEventListener("change", updateAdTargetSummary);
  document.getElementById("ad-image-file")?.addEventListener("change", (e) => {
    const f = e.target.files[0]; if (!f) return;
    loadFileImage(f, (img) => {
      const c = document.createElement("canvas"), scale = Math.min(560 / img.width, 320 / img.height, 1);
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      _pendingAdImgSrc = c.toDataURL("image/jpeg", 0.84);
      const pv = document.getElementById("ad-img-preview"), pw = document.getElementById("ad-img-preview-wrap");
      if (pv) pv.src = _pendingAdImgSrc; if (pw) pw.hidden = false;
    });
  });
  document.getElementById("ad-clear-img-btn")?.addEventListener("click", () => { _pendingAdImgSrc = ""; const pw = document.getElementById("ad-img-preview-wrap"); if (pw) pw.hidden = true; });
  document.getElementById("create-ad-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = document.getElementById("ad-title").value.trim(), body = document.getElementById("ad-body").value.trim();
    const ctaLabel = document.getElementById("ad-cta-label").value.trim() || "Explore";
    const rawLink = document.getElementById("ad-cta-link").value.trim(), ctaLink = safeHttpUrl(rawLink);
    if (rawLink && !ctaLink) { alert("Destination link must start with https://, http://, or #."); return; }
    const targetExp = document.getElementById("ad-target-exp").value;
    const [priceStr, maxStr] = document.getElementById("ad-tier-select").value.split("|");
    const price = parseInt(priceStr, 10) || 75, maxImpressions = parseInt(maxStr, 10) || 100;
    if (!title || !body) return;
    const users = getUsers(), buyer = ensureUserFields(users[state.user]), totalAvail = buyer.stickers + buyer.earnedStickers;
    if (totalAvail < price) { alert(`Need ${price} Crowns (you have ${totalAvail}).`); if (walletModal) walletModal.hidden = false; return; }
    if (!confirm(`Pay ${price} Crowns directly to the Owner to launch this ad (final once delivered)?`)) return;
    if (buyer.stickers >= price) buyer.stickers -= price; else { const rem = price - buyer.stickers; buyer.stickers = 0; buyer.earnedStickers -= rem; }
    const p = getPlatformData(); p.adRevenueCrowns = (p.adRevenueCrowns || 0) + price; p.acc2Balance += price;
    const ownerUname = findOwnerUsername();
    if (ownerUname && ownerUname !== state.user) { if (!users[ownerUname]) users[ownerUname] = ensureUserFields({}); ensureUserFields(users[ownerUname]).earnedStickers += price; }
    const newAd = { id: uid("ad_"), title, body, ctaLabel, ctaLink, imgSrc: safeImgUrl(_pendingAdImgSrc), creator: state.user, targetPersonas: [..._adTargetPersonas], targetGuilds: [..._adTargetGuilds], targetExp, pricePaid: price, maxImpressions, impressions: 0, clicks: 0, seenByUsers: [], status: "active", createdAt: new Date().toLocaleDateString() };
    p.ads.unshift(newAd); p.transactions.unshift(`@${state.user} paid ${price} Crowns to Owner for Ad "${title}"`);
    saveUsers(users); savePlatformData(p); pushCommunityActionToCloud("launchAd", newAd); syncWalletUI();
    _pendingAdImgSrc = ""; _adTargetPersonas = []; _adTargetGuilds = [];
    const pw = document.getElementById("ad-img-preview-wrap"); if (pw) pw.hidden = true;
    e.target.reset(); renderAdsStudio(); alert("Ad launched!");
  });

  function userMatchesAd(ad, u) {
    const pOk = !ad.targetPersonas?.length || ad.targetPersonas.some((r) => (u.personaRoles || []).includes(r));
    const gOk = !ad.targetGuilds?.length || ad.targetGuilds.some((g) => (u.guildTags || []).includes(g));
    const eOk = !ad.targetExp || ad.targetExp === "any" || u.expLevel === ad.targetExp;
    return pOk && gOk && eOk;
  }
  async function checkAndShowTargetedAd() {
    if (!state.user) return;
    const users = getUsers(), u = ensureUserFields(users[state.user]), p = getPlatformData();
    const opaqueHash = "h_" + (await sha256Hex((state.email || state.phone || state.user).toLowerCase())).slice(0, 16);
    const candidate = p.ads.find((ad) => ad.status === "active" && ad.impressions < ad.maxImpressions && ad.creator !== state.user && !ad.alreadySeenByMe && !u.seenAdIds.includes(ad.id) && !(ad.seenByUsers || []).includes(opaqueHash) && userMatchesAd(ad, u));
    if (!candidate) return;
    u.seenAdIds.push(candidate.id); if (!Array.isArray(candidate.seenByUsers)) candidate.seenByUsers = [];
    candidate.seenByUsers.push(opaqueHash); candidate.alreadySeenByMe = true; candidate.impressions += 1;
    if (candidate.impressions >= candidate.maxImpressions) candidate.status = "completed";
    saveUsers(users); savePlatformData(p); pushCommunityActionToCloud("recordAdView", { adId: candidate.id });
    showTargetedAdPopup(candidate, false);
  }
  function showTargetedAdPopup(ad, isPreview = false) {
    const modal = document.getElementById("targeted-ad-modal"); if (!modal) return;
    _activePopupAd = { ad, isPreview };
    document.getElementById("popup-ad-badge").textContent = isPreview ? "Ad Pop-Up Preview" : "Sponsored";
    const imgEl = document.getElementById("popup-ad-img"), safeImg = safeImgUrl(ad.imgSrc);
    if (safeImg) { imgEl.src = safeImg; imgEl.hidden = false; } else imgEl.hidden = true;
    document.getElementById("popup-ad-title").textContent = ad.title;
    document.getElementById("popup-ad-body").textContent = ad.body;
    document.getElementById("popup-ad-cta-btn").textContent = ad.ctaLabel || "Explore";
    document.getElementById("popup-ad-meta").textContent = `Promoted by @${ad.creator} • Shown once per user`;
    const tagsEl = document.getElementById("popup-ad-match-tags"); tagsEl.innerHTML = "";
    (ad.targetPersonas || []).forEach((id) => { const r = PERSONA_ROLES.find((x) => x.id === id); if (r) tagsEl.innerHTML += `<span class="official-badge">${uiIcon(r.icon)} ${escHtml(r.label)}</span>`; });
    (ad.targetGuilds || []).forEach((id) => { const g = ALL_GUILDS.find((x) => x.id === id); if (g) tagsEl.innerHTML += `<span class="tier-badge tier-Rare">${escHtml(g.name)}</span>`; });
    modal.hidden = false;
  }
  function closeTargetedAdPopup() { const m = document.getElementById("targeted-ad-modal"); if (m) m.hidden = true; _activePopupAd = null; }
  document.getElementById("close-targeted-ad")?.addEventListener("click", closeTargetedAdPopup);
  document.getElementById("popup-ad-dismiss-btn")?.addEventListener("click", closeTargetedAdPopup);
  document.getElementById("popup-ad-cta-btn")?.addEventListener("click", () => {
    if (!_activePopupAd) return; const { ad, isPreview } = _activePopupAd;
    if (!isPreview) { const p = getPlatformData(), target = p.ads.find((x) => x.id === ad.id); if (target) { target.clicks = (target.clicks || 0) + 1; savePlatformData(p); pushCommunityActionToCloud("recordAdClick", { adId: ad.id }); } }
    closeTargetedAdPopup();
    const link = safeHttpUrl(ad.ctaLink); if (!link) return;
    if (link.startsWith("#")) { const v = link.slice(1); if (views[v] || v === "newsstand") showView(v); }
    else window.open(link, "_blank", "noopener,noreferrer");
  });

  const walletModal = document.getElementById("wallet-modal");
  document.getElementById("wallet-pill-btn")?.addEventListener("click", () => { syncWalletUI(); if (walletModal) walletModal.hidden = false; });
  document.getElementById("close-wallet-modal")?.addEventListener("click", () => { if (walletModal) walletModal.hidden = true; });
  walletModal?.addEventListener("click", (e) => { if (e.target === walletModal) walletModal.hidden = true; });
  document.querySelectorAll(".topup-btn").forEach((btn) => btn.addEventListener("click", () => alert("Real-money Top-Ups are locked until server payment webhooks & guardian KYC are ready.")));

  /* CANVAS & TILTED LINE MATH */
  function getCanvasCoords(c, evt) { const r = c.getBoundingClientRect(); return { x: ((evt.clientX - r.left) * c.width) / r.width, y: ((evt.clientY - r.top) * c.height) / r.height }; }
  function normalizeBox(p1, p2) { return { x: Math.min(p1.x, p2.x), y: Math.min(p1.y, p2.y), w: Math.abs(p2.x - p1.x), h: Math.abs(p2.y - p1.y) }; }
  function lineLength(l) { return Math.hypot(l.x2 - l.x1, l.y2 - l.y1); }

  function getOrientedBox(lines) {
    if (!lines || !lines.length) return null;
    if (lines.length === 1) { const l = lines[0], len = lineLength(l), a = Math.atan2(l.y2 - l.y1, l.x2 - l.x1), h = Math.abs(Math.cos(a)) >= Math.abs(Math.sin(a)); return { cx: (l.x1 + l.x2) / 2, cy: (l.y1 + l.y2) / 2, major: len, minor: 0, widthPx: h ? len : 0, heightPx: h ? 0 : len, angle: a, corners: null }; }
    const pts = [], angles = []; for (const l of lines) { pts.push({ x: l.x1, y: l.y1 }, { x: l.x2, y: l.y2 }); angles.push(Math.atan2(l.y2 - l.y1, l.x2 - l.x1)); }
    for (let d = 0; d < 180; d++) angles.push((d * Math.PI) / 180);
    let best = null;
    for (const th of angles) {
      const cos = Math.cos(th), sin = Math.sin(th); let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
      for (const p of pts) { const u = p.x * cos + p.y * sin, v = -p.x * sin + p.y * cos; if (u < minU) minU = u; if (u > maxU) maxU = u; if (v < minV) minV = v; if (v > maxV) maxV = v; }
      const w = maxU - minU, h = maxV - minV, area = w * h; if (!best || area < best.area) best = { theta: th, cos, sin, minU, maxU, minV, maxV, w, h, area };
    }
    let major = best.w, minor = best.h, angle = best.theta; if (minor > major) { [major, minor] = [minor, major]; angle += Math.PI / 2; }
    const majH = Math.abs(Math.cos(angle)) >= Math.abs(Math.sin(angle)), uMid = (best.minU + best.maxU) / 2, vMid = (best.minV + best.maxV) / 2;
    return { cx: uMid * best.cos - vMid * best.sin, cy: uMid * best.sin + vMid * best.cos, major, minor, widthPx: majH ? major : minor, heightPx: majH ? minor : major, angle, corners: [[best.minU, best.minV], [best.maxU, best.minV], [best.maxU, best.maxV], [best.minU, best.maxV]].map(([u, v]) => ({ x: u * best.cos - v * best.sin, y: u * best.sin + v * best.cos })) };
  }
  function fitCanvasToImage(canvas, img) { const r = Math.min(860 / img.width, 560 / img.height, 1.5); canvas.width = Math.round(img.width * r); canvas.height = Math.round(img.height * r); }
  function drawLabeledBox(ctx, box, color, label) {
    if (!box) return; ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.fillStyle = color + "26"; ctx.fillRect(box.x, box.y, box.w, box.h); ctx.strokeRect(box.x, box.y, box.w, box.h);
    ctx.font = "bold 12px -apple-system, system-ui"; const tw = ctx.measureText(label).width + 12, ly = Math.max(0, box.y - 22);
    ctx.fillStyle = color; ctx.fillRect(box.x, ly, tw, 20); ctx.fillStyle = "#0b0b0d"; ctx.fillText(label, box.x + 6, ly + 14); ctx.restore();
  }
  function drawTiltedLine(ctx, line, color, label) {
    if (!line) return; ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 3.5; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(line.x1, line.y1); ctx.lineTo(line.x2, line.y2); ctx.stroke();
    ctx.fillStyle = color; ctx.strokeStyle = "#0b0b0d"; ctx.lineWidth = 1.5; [[line.x1, line.y1], [line.x2, line.y2]].forEach(([px, py]) => { ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
    const mx = (line.x1 + line.x2) / 2, my = (line.y1 + line.y2) / 2, fl = `${label} (${Math.round(lineLength(line))} px)`;
    ctx.font = "bold 12px -apple-system, system-ui"; const tw = ctx.measureText(fl).width + 12, bx = Math.max(4, Math.min(ctx.canvas.width - tw - 4, mx - tw / 2)), by = Math.max(4, my - 24);
    ctx.fillStyle = "rgba(10,10,14,0.88)"; ctx.fillRect(bx, by, tw, 20); ctx.strokeStyle = color; ctx.lineWidth = 1.2; ctx.strokeRect(bx, by, tw, 20); ctx.fillStyle = color; ctx.fillText(fl, bx + 6, by + 14); ctx.restore();
  }
  function drawMultiLines(ctx, lines, color, label) {
    if (!lines || !lines.length) return;
    lines.forEach((l, i) => drawTiltedLine(ctx, l, color, lines.length > 1 ? `${label} #${i + 1}` : label));
    if (lines.length > 1) {
      const obb = getOrientedBox(lines);
      if (obb && obb.corners) {
        ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash([7, 5]); ctx.beginPath(); ctx.moveTo(obb.corners[0].x, obb.corners[0].y); for (let i = 1; i < 4; i++) ctx.lineTo(obb.corners[i].x, obb.corners[i].y); ctx.closePath(); ctx.stroke();
        const s = `${label} Span: ${Math.round(obb.minor)}×${Math.round(obb.major)} px`; ctx.font = "bold 12px -apple-system, system-ui";
        const tw = ctx.measureText(s).width + 12, lx = Math.max(4, Math.min(ctx.canvas.width - tw - 4, obb.cx - tw / 2)), ly = Math.min(ctx.canvas.height - 24, Math.max(4, obb.cy + 14));
        ctx.setLineDash([]); ctx.fillStyle = "rgba(10,10,14,0.9)"; ctx.fillRect(lx, ly, tw, 20); ctx.fillStyle = color; ctx.fillText(s, lx + 6, ly + 14); ctx.restore();
      }
    }
  }

  async function startCamera(v, b) { stopActiveCamera(); try { const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false }); state.activeStream = s; v.srcObject = s; b.hidden = false; } catch (e) { alert("Camera unavailable (" + e.message + ")."); } }
  function captureVideoFrame(v, cb) { const c = document.createElement("canvas"); c.width = v.videoWidth || 800; c.height = v.videoHeight || 600; c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); const img = new Image(); img.onload = () => cb(img); img.src = c.toDataURL("image/png"); stopActiveCamera(); }
  function loadFileImage(file, cb) { if (!file) return; const r = new FileReader(); r.onload = (e) => { const img = new Image(); img.onload = () => cb(img); img.src = e.target.result; }; r.readAsDataURL(file); }

  function drawIllustratedHand(ctx, x, y, sc = 1, rot = 0) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc); ctx.fillStyle = "#e8b48e"; ctx.strokeStyle = "#b97f59"; ctx.lineWidth = 2;
    ctx.roundRect(-38, -20, 76, 95, 22); ctx.fill(); ctx.stroke();
    [{ x: -54, y: 12, w: 20, h: 48, r: -0.45 }, { x: -34, y: -92, w: 17, h: 78, r: -0.05 }, { x: -11, y: -104, w: 18, h: 90, r: 0 }, { x: 13, y: -94, w: 17, h: 80, r: 0.05 }, { x: 35, y: -74, w: 15, h: 62, r: 0.14 }].forEach((f) => {
      ctx.save(); ctx.translate(f.x + f.w / 2, f.y + f.h); ctx.rotate(f.r); ctx.roundRect(-f.w / 2, -f.h, f.w, f.h, f.w / 2); ctx.fill(); ctx.stroke(); ctx.restore();
    });
    ctx.restore();
  }
  function generateDemoCalibrationImage(cb) {
    const c = document.createElement("canvas"); c.width = 800; c.height = 540; const ctx = c.getContext("2d");
    ctx.fillStyle = "#d6c5ad"; ctx.fillRect(0, 0, 800, 540); ctx.strokeStyle = "#c2ae92";
    for (let y = 0; y < 540; y += 35) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(800, y); ctx.stroke(); }
    ctx.save(); ctx.translate(230, 275); ctx.rotate(-0.38); ctx.fillStyle = "#2563eb"; ctx.roundRect(-10, -105, 20, 185, 6); ctx.fill();
    ctx.fillStyle = "#e2e8f0"; ctx.beginPath(); ctx.moveTo(-10, 80); ctx.lineTo(10, 80); ctx.lineTo(0, 108); ctx.closePath(); ctx.fill(); ctx.restore();
    drawIllustratedHand(ctx, 485, 290, 1.35, 0.24);
    ctx.fillStyle = "rgba(15,23,42,0.72)"; ctx.font = "bold 16px system-ui"; ctx.fillText("DEMO PHOTO: Tilted Reference Object beside Tilted Hand", 24, 34);
    const img = new Image(); img.onload = () => cb(img); img.src = c.toDataURL("image/png");
  }
  function generateDemoBagImage(cb) {
    const c = document.createElement("canvas"); c.width = 840; c.height = 560; const ctx = c.getContext("2d");
    ctx.fillStyle = "#cbd5e1"; ctx.fillRect(0, 0, 840, 560); drawIllustratedHand(ctx, 145, 340, 0.95, -0.2);
    ctx.save(); ctx.translate(520, 285); ctx.rotate(0.08); ctx.strokeStyle = "#1e293b"; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(0, -175, 40, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = "#1d4ed8"; ctx.strokeStyle = "#1e3a8a"; ctx.lineWidth = 4; ctx.roundRect(-145, -170, 290, 355, 48); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#2563eb"; ctx.roundRect(-130, -150, 260, 155, 32); ctx.fill(); ctx.fillStyle = "#1e40af"; ctx.roundRect(-105, 25, 210, 130, 22); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#facc15"; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.moveTo(-88, 45); ctx.lineTo(88, 45); ctx.stroke(); ctx.restore();
    ctx.fillStyle = "rgba(15,23,42,0.75)"; ctx.font = "bold 16px system-ui"; ctx.fillText("DEMO PHOTO: Tilted Hand beside Object", 24, 34);
    const img = new Image(); img.onload = () => cb(img); img.src = c.toDataURL("image/png");
  }

  /* HANDSCALE */
  const calCanvas = document.getElementById("cal-canvas"), calCtx = calCanvas ? calCanvas.getContext("2d") : null;
  function setCalImage(img) { state.cal.image = img; state.cal.penLines = []; state.cal.handLines = []; fitCanvasToImage(calCanvas, img); document.getElementById("cal-result").hidden = true; updateCalStatuses(); renderCalCanvas(); }
  function updateCalStatuses() {
    const pe = document.getElementById("cal-pen-status"), he = document.getElementById("cal-hand-status"), pc = state.cal.penLines.length, hc = state.cal.handLines.length;
    document.getElementById("undo-cal-pen-btn").disabled = pc === 0; document.getElementById("clear-cal-pen-btn").disabled = pc === 0;
    document.getElementById("undo-cal-hand-btn").disabled = hc === 0; document.getElementById("clear-cal-hand-btn").disabled = hc === 0;
    if (pc > 0) { pe.textContent = `Reference: ${pc} line${pc > 1 ? "s" : ""} (${Math.round(getOrientedBox(state.cal.penLines).major)} px)`; pe.classList.add("done"); } else { pe.textContent = "Reference lines: 0 drawn"; pe.classList.remove("done"); }
    if (hc > 0) { const o = getOrientedBox(state.cal.handLines); he.textContent = `Hand: ${hc} line${hc > 1 ? "s" : ""} (${o.minor > 4 ? `${Math.round(o.minor)}×${Math.round(o.major)} px` : `${Math.round(o.major)} px`})`; he.classList.add("done"); } else { he.textContent = "Hand lines: 0 drawn"; he.classList.remove("done"); }
    document.getElementById("calc-hand-btn").disabled = !(pc > 0 && hc > 0);
  }
  function renderCalCanvas() {
    if (!calCtx) return; calCtx.clearRect(0, 0, calCanvas.width, calCanvas.height);
    if (!state.cal.image) { calCtx.fillStyle = "#111114"; calCtx.fillRect(0, 0, calCanvas.width, calCanvas.height); calCtx.fillStyle = "#a1a1aa"; calCtx.font = "16px system-ui"; calCtx.textAlign = "center"; calCtx.fillText("Upload a photo, use camera, or click Demo", calCanvas.width / 2, calCanvas.height / 2); calCtx.textAlign = "left"; return; }
    calCtx.drawImage(state.cal.image, 0, 0, calCanvas.width, calCanvas.height);
    drawMultiLines(calCtx, state.cal.penLines, "#0a84ff", document.getElementById("ref-name").value.trim() || "Reference");
    drawMultiLines(calCtx, state.cal.handLines, "#30d158", "Hand");
    if (state.cal.liveLine) drawTiltedLine(calCtx, state.cal.liveLine, state.cal.mode === "pen" ? "#0a84ff" : "#30d158", "Line");
  }
  document.getElementById("cal-cam-btn")?.addEventListener("click", () => startCamera(document.getElementById("cal-video"), document.getElementById("cal-cam-box")));
  document.getElementById("cal-snap-btn")?.addEventListener("click", () => captureVideoFrame(document.getElementById("cal-video"), setCalImage));
  document.getElementById("cal-upload")?.addEventListener("change", (e) => loadFileImage(e.target.files[0], setCalImage));
  document.getElementById("cal-demo-btn")?.addEventListener("click", () => generateDemoCalibrationImage(setCalImage));
  document.getElementById("mark-pen-btn")?.addEventListener("click", () => { state.cal.mode = "pen"; document.getElementById("mark-pen-btn").classList.add("active"); document.getElementById("mark-hand-cal-btn").classList.remove("active"); });
  document.getElementById("mark-hand-cal-btn")?.addEventListener("click", () => { state.cal.mode = "hand"; document.getElementById("mark-hand-cal-btn").classList.add("active"); document.getElementById("mark-pen-btn").classList.remove("active"); });
  document.getElementById("undo-cal-pen-btn")?.addEventListener("click", () => { state.cal.penLines.pop(); updateCalStatuses(); renderCalCanvas(); });
  document.getElementById("clear-cal-pen-btn")?.addEventListener("click", () => { state.cal.penLines = []; updateCalStatuses(); renderCalCanvas(); });
  document.getElementById("undo-cal-hand-btn")?.addEventListener("click", () => { state.cal.handLines.pop(); updateCalStatuses(); renderCalCanvas(); });
  document.getElementById("clear-cal-hand-btn")?.addEventListener("click", () => { state.cal.handLines = []; updateCalStatuses(); renderCalCanvas(); });
  calCanvas?.addEventListener("pointerdown", (e) => { if (!state.cal.image) return; state.cal.dragging = true; state.cal.startPt = getCanvasCoords(calCanvas, e); state.cal.liveLine = null; });
  calCanvas?.addEventListener("pointermove", (e) => { if (!state.cal.dragging) return; const p = getCanvasCoords(calCanvas, e); state.cal.liveLine = { x1: state.cal.startPt.x, y1: state.cal.startPt.y, x2: p.x, y2: p.y }; renderCalCanvas(); });
  calCanvas?.addEventListener("pointerup", () => { if (!state.cal.dragging) return; state.cal.dragging = false; if (state.cal.liveLine && lineLength(state.cal.liveLine) > 8) { if (state.cal.mode === "pen") state.cal.penLines.push(state.cal.liveLine); else state.cal.handLines.push(state.cal.liveLine); } state.cal.liveLine = null; updateCalStatuses(); renderCalCanvas(); });
  document.getElementById("calc-hand-btn")?.addEventListener("click", () => {
    const len = parseFloat(document.getElementById("ref-length").value), name = document.getElementById("ref-name").value.trim() || "Reference";
    if (!len || len <= 0) { alert("Enter valid cm length."); return; }
    const penOBB = getOrientedBox(state.cal.penLines), handOBB = getOrientedBox(state.cal.handLines), cmPerPx = len / penOBB.major, hLen = handOBB.major * cmPerPx, hWid = handOBB.minor * cmPerPx;
    saveUserHand({ widthCm: hWid, heightCm: hLen, majorCm: hLen, refName: name, refLengthCm: len });
    document.getElementById("cal-result").hidden = false;
    document.getElementById("cal-result-text").textContent = hWid > 0.5 ? `${hWid.toFixed(1)} cm wide × ${hLen.toFixed(1)} cm long` : `${hLen.toFixed(1)} cm long`;
  });
  document.getElementById("go-measure-btn")?.addEventListener("click", () => showView("measure"));

  const measCanvas = document.getElementById("meas-canvas"), measCtx = measCanvas ? measCanvas.getContext("2d") : null;
  function setMeasImage(img) { state.meas.image = img; state.meas.handLines = []; state.meas.objLines = []; state.meas.objDims = null; fitCanvasToImage(measCanvas, img); document.getElementById("meas-result").hidden = true; updateMeasStatuses(); renderMeasCanvas(); }
  function updateMeasStatuses() {
    const he = document.getElementById("meas-hand-status"), oe = document.getElementById("meas-obj-status"), hc = state.meas.handLines.length, oc = state.meas.objLines.length;
    document.getElementById("undo-meas-hand-btn").disabled = hc === 0; document.getElementById("clear-meas-hand-btn").disabled = hc === 0;
    document.getElementById("undo-meas-obj-btn").disabled = oc === 0; document.getElementById("clear-meas-obj-btn").disabled = oc === 0;
    if (hc > 0) { const o = getOrientedBox(state.meas.handLines); he.textContent = `Hand: ${hc} line${hc > 1 ? "s" : ""} (${o.minor > 4 ? `${Math.round(o.minor)}×${Math.round(o.major)} px` : `${Math.round(o.major)} px`})`; he.classList.add("done"); } else { he.textContent = "Hand lines: 0 drawn"; he.classList.remove("done"); }
    if (oc > 0) { const o = getOrientedBox(state.meas.objLines); oe.textContent = `Object: ${oc} line${oc > 1 ? "s" : ""} (${o.minor > 4 ? `${Math.round(o.widthPx)}×${Math.round(o.heightPx)} px` : `${Math.round(o.major)} px`})`; oe.classList.add("done"); } else { oe.textContent = "Object lines: 0 drawn"; oe.classList.remove("done"); }
    document.getElementById("calc-obj-btn").disabled = !(hc > 0 && oc > 0);
  }
  function renderMeasCanvas() {
    if (!measCtx) return; measCtx.clearRect(0, 0, measCanvas.width, measCanvas.height);
    if (!state.meas.image) { measCtx.fillStyle = "#111114"; measCtx.fillRect(0, 0, measCanvas.width, measCanvas.height); measCtx.fillStyle = "#a1a1aa"; measCtx.font = "16px system-ui"; measCtx.textAlign = "center"; measCtx.fillText("Upload hand + object, use camera, or click Demo", measCanvas.width / 2, measCanvas.height / 2); measCtx.textAlign = "left"; return; }
    measCtx.drawImage(state.meas.image, 0, 0, measCanvas.width, measCanvas.height);
    drawMultiLines(measCtx, state.meas.handLines, "#30d158", "Hand"); drawMultiLines(measCtx, state.meas.objLines, "#ffd60a", document.getElementById("target-name").value.trim() || "Object");
    if (state.meas.liveLine) drawTiltedLine(measCtx, state.meas.liveLine, state.meas.mode === "hand" ? "#30d158" : "#ffd60a", "Line");
  }
  document.getElementById("meas-cam-btn")?.addEventListener("click", () => startCamera(document.getElementById("meas-video"), document.getElementById("meas-cam-box")));
  document.getElementById("meas-snap-btn")?.addEventListener("click", () => captureVideoFrame(document.getElementById("meas-video"), setMeasImage));
  document.getElementById("meas-upload")?.addEventListener("change", (e) => loadFileImage(e.target.files[0], setMeasImage));
  document.getElementById("meas-demo-btn")?.addEventListener("click", () => generateDemoBagImage(setMeasImage));
  document.getElementById("mark-hand-meas-btn")?.addEventListener("click", () => { state.meas.mode = "hand"; document.getElementById("mark-hand-meas-btn").classList.add("active"); document.getElementById("mark-obj-meas-btn").classList.remove("active"); });
  document.getElementById("mark-obj-meas-btn")?.addEventListener("click", () => { state.meas.mode = "obj"; document.getElementById("mark-obj-meas-btn").classList.add("active"); document.getElementById("mark-hand-meas-btn").classList.remove("active"); });
  document.getElementById("undo-meas-hand-btn")?.addEventListener("click", () => { state.meas.handLines.pop(); updateMeasStatuses(); renderMeasCanvas(); });
  document.getElementById("clear-meas-hand-btn")?.addEventListener("click", () => { state.meas.handLines = []; updateMeasStatuses(); renderMeasCanvas(); });
  document.getElementById("undo-meas-obj-btn")?.addEventListener("click", () => { state.meas.objLines.pop(); updateMeasStatuses(); renderMeasCanvas(); });
  document.getElementById("clear-meas-obj-btn")?.addEventListener("click", () => { state.meas.objLines = []; updateMeasStatuses(); renderMeasCanvas(); });
  measCanvas?.addEventListener("pointerdown", (e) => { if (!state.meas.image) return; state.meas.dragging = true; state.meas.startPt = getCanvasCoords(measCanvas, e); state.meas.liveLine = null; });
  measCanvas?.addEventListener("pointermove", (e) => { if (!state.meas.dragging) return; const p = getCanvasCoords(measCanvas, e); state.meas.liveLine = { x1: state.meas.startPt.x, y1: state.meas.startPt.y, x2: p.x, y2: p.y }; renderMeasCanvas(); });
  measCanvas?.addEventListener("pointerup", () => { if (!state.meas.dragging) return; state.meas.dragging = false; if (state.meas.liveLine && lineLength(state.meas.liveLine) > 8) { if (state.meas.mode === "hand") state.meas.handLines.push(state.meas.liveLine); else state.meas.objLines.push(state.meas.liveLine); } state.meas.liveLine = null; updateMeasStatuses(); renderMeasCanvas(); });
  document.getElementById("calc-obj-btn")?.addEventListener("click", () => {
    if (!state.hand) return;
    const hOBB = getOrientedBox(state.meas.handLines), oOBB = getOrientedBox(state.meas.objLines), savedMaj = state.hand.majorCm || Math.max(state.hand.widthCm, state.hand.heightCm), cmPerPx = savedMaj / hOBB.major;
    const w = oOBB.widthPx * cmPerPx, h = oOBB.heightPx * cmPerPx, maj = oOBB.major * cmPerPx, hw = w / (state.hand.widthCm > 0.5 ? state.hand.widthCm : savedMaj), hh = h / savedMaj, name = document.getElementById("target-name").value.trim() || "Object";
    state.meas.cmPerPx = cmPerPx; state.meas.objDims = { name, widthCm: w, heightCm: h, majorCm: maj, handsW: hw, handsH: hh };
    document.getElementById("meas-result").hidden = false; document.getElementById("meas-obj-title").textContent = `${name} Dimensions:`;
    document.getElementById("meas-result-cm").textContent = oOBB.minor > 4 ? `${w.toFixed(1)} cm × ${h.toFixed(1)} cm` : `${maj.toFixed(1)} cm`;
    document.getElementById("meas-result-hands").textContent = oOBB.minor > 4 ? `≈ ${hw.toFixed(2)} Hand-Widths × ${hh.toFixed(2)} Hand-Lengths` : `≈ ${(maj / savedMaj).toFixed(2)} Hand-Lengths`;
    syncHandUI();
  });
  document.getElementById("go-studio-btn")?.addEventListener("click", () => {
    state.studio.image = state.meas.image; state.studio.cmPerPx = state.meas.cmPerPx; state.studio.figurePoints = null; state.studio.tempPoints = []; state.studio.layers = []; state.studio.selectedId = null;
    fitCanvasToImage(studioCanvas, state.studio.image); setStudioTool("select"); refreshLayersUI(); refreshSelectedPropsUI(); showView("studio");
  });

  /* STUDIO */
  const studioCanvas = document.getElementById("studio-canvas"), studioCtx = studioCanvas ? studioCanvas.getContext("2d") : null;
  document.querySelectorAll(".rail-btn").forEach((btn) => btn.addEventListener("click", () => { const tab = btn.dataset.rail; document.querySelectorAll(".rail-btn").forEach((b) => b.classList.remove("active")); btn.classList.add("active"); document.querySelectorAll(".drawer-tab").forEach((el) => (el.hidden = true)); const t = document.getElementById(`tab-${tab}`); if (t) t.hidden = false; }));
  document.getElementById("studio-go-sellers-btn")?.addEventListener("click", () => showView("sellers"));
  function setStudioTool(tool) { state.studio.tool = tool; state.studio.isDrawing = false; state.studio.tempPoints = []; state.studio.liveRect = null; document.querySelectorAll("[data-studio-tool]").forEach((b) => b.classList.toggle("active", b.dataset.studioTool === tool)); const fp = document.getElementById("finish-poly-btn"); if (fp) fp.hidden = tool !== "fig-polygon"; if (studioCanvas) studioCanvas.style.cursor = tool === "select" ? "default" : "crosshair"; }
  document.querySelectorAll("[data-studio-tool]").forEach((b) => b.addEventListener("click", () => setStudioTool(b.dataset.studioTool)));

  const previewCanvases = [];
  function renderElementsGrid() {
    const grid = document.getElementById("elements-grid"); if (!grid) return; grid.innerHTML = ""; previewCanvases.length = 0;
    const platform = getPlatformData(), userRec = getCurrentUserRecord(), owned = userRec ? userRec.ownedItems : ["duck", "star"];
    [...platform.officialCatalog].sort((a, b) => (isMarked(b.id) ? 1 : 0) - (isMarked(a.id) ? 1 : 0)).forEach((item) => {
      const marked = isMarked(item.id), isSoldOut = item.maxCopies > 0 && item.remaining <= 0, isOwned = item.price === 0 || owned.includes(item.id);
      const tile = document.createElement("div"); tile.className = "element-tile" + (isOwned ? "" : " locked") + (marked ? " owner-marked-card" : ""); tile.draggable = isOwned;
      if (item.isBuiltin) { const c = document.createElement("canvas"); c.width = 72; c.height = 72; tile.appendChild(c); previewCanvases.push({ id: item.id, canvas: c, ctx: c.getContext("2d") }); }
      else { const im = document.createElement("img"); im.src = safeImgUrl(item.imgSrc); tile.appendChild(im); }
      const label = document.createElement("span"); label.textContent = item.name;
      const offBadge = document.createElement("div"); offBadge.className = "official-badge"; offBadge.textContent = "Official";
      tile.append(label, offBadge);
      if (marked) { const mb = document.createElement("div"); mb.className = "marked-badge"; mb.textContent = "Owner's Pick"; tile.appendChild(mb); }
      const badge = document.createElement("div"); badge.className = "price-badge" + (isOwned ? " owned" : "");
      badge.innerHTML = isOwned ? "OWNED" : isSoldOut ? "SOLD OUT" : item.price === 0 ? "FREE" : `${COIN_HTML} ${Number(item.price) || 0}`;
      tile.appendChild(badge);
      if (item.maxCopies > 0) { const st = document.createElement("small"); st.className = "muted"; st.style.fontSize = "0.64rem"; st.textContent = `${item.remaining}/${item.maxCopies} left`; tile.appendChild(st); }
      grid.appendChild(tile);
      tile.addEventListener("dragstart", (e) => { if (!isOwned) { e.preventDefault(); return; } e.dataTransfer.setData("text/plain", JSON.stringify(item.isBuiltin ? { kind: "sticker", id: item.id, name: item.name } : { kind: "official-img", item })); });
      tile.addEventListener("click", () => {
        if (!isOwned) {
          if (isSoldOut) { alert("Sold out!"); return; }
          if (!confirm(`Unlock Official "${item.name}" for ${item.price} Crowns?`)) return;
          if (!purchaseWithStickers({ price: item.price, sellerUsername: null, itemId: item.id, label: item.name, isOfficial: true, extraImgObj: item.isBuiltin ? null : { id: item.id, title: item.name, imgSrc: safeImgUrl(item.imgSrc) } })) return;
          if (item.maxCopies > 0) { const p = getPlatformData(), target = p.officialCatalog.find((x) => x.id === item.id); if (target && target.remaining > 0) { target.remaining--; savePlatformData(p); pushCommunityActionToCloud("decrementStock", { isOfficial: true, itemId: item.id }); } }
          renderElementsGrid();
        }
        if (item.isBuiltin) addStickerLayer(item.id, item.name, null, true);
        else { const safe = safeImgUrl(item.imgSrc); if (safe) { const img = new Image(); img.onload = () => addImageLayer(img, item.name, null, true); img.src = safe; } }
      });
    });
  }

  function renderOwnedCollection() {
    const grid = document.getElementById("owned-collection-grid"); if (!grid) return; grid.innerHTML = "";
    const userRec = getCurrentUserRecord(), platform = getPlatformData(); if (!userRec) return;
    const imgs = [...userRec.ownedImages];
    platform.marketItems.forEach((m) => { if ((m.seller === state.user || userRec.ownedItems.includes(m.id)) && !imgs.some((x) => x.id === m.id)) imgs.push({ id: m.id, title: m.title, imgSrc: m.imgSrc }); });
    if (!imgs.length) { grid.innerHTML = `<div class="muted small" style="grid-column:1/-1;">No community items yet.</div>`; return; }
    imgs.forEach((it) => {
      const safe = safeImgUrl(it.imgSrc); if (!safe) return;
      const tile = document.createElement("div"); tile.className = "element-tile"; tile.draggable = true;
      tile.innerHTML = `<img src="${escHtml(safe)}" /><span>${escHtml(it.title)}</span>`; grid.appendChild(tile);
      tile.addEventListener("dragstart", (e) => e.dataTransfer.setData("text/plain", JSON.stringify({ kind: "owned-img", item: { ...it, imgSrc: safe } })));
      tile.addEventListener("click", () => { const img = new Image(); img.onload = () => addImageLayer(img, it.title, null, true); img.src = safe; });
    });
  }

  function getSimpleImageHash(img) {
    const c = document.createElement("canvas"); c.width = 16; c.height = 16; const ctx = c.getContext("2d"); ctx.drawImage(img, 0, 0, 16, 16);
    const d = ctx.getImageData(0, 0, 16, 16).data, lum = [];
    for (let i = 0; i < d.length; i += 16) lum.push(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    const avg = lum.reduce((s, v) => s + v, 0) / lum.length;
    return lum.map((v) => (v > avg ? "1" : "0")).join("");
  }

  /* MARKET PART 3: DESIGNS + PACKS (Seller Gate + Credits) */
  window.setDesignGuildFilter = function (g, q = "") { state.designGuildFilter = g || "all"; state.marketSearch = (q || "").trim().toLowerCase(); renderMarketGrid(); };
  function updateSellFormPreview() {
    const pEl = document.getElementById("sell-price"), sp = document.getElementById("sell-preview-split"); if (!pEl || !sp) return;
    const taxPct = getPlatformData().taxPercent ?? 30, p = Math.max(0, parseInt(pEl.value || "0", 10)), tax = p > 0 ? Math.max(1, Math.round(p * (taxPct / 100))) : 0;
    sp.innerHTML = p === 0 ? "Free for everyone (0 Crowns)" : `Price ${p} ${COIN_HTML} -> You earn ${p - tax} ${COIN_HTML} (70%) • Platform ${tax} ${COIN_HTML}`;
  }
  document.getElementById("sell-price")?.addEventListener("input", updateSellFormPreview);

  document.getElementById("sell-file")?.addEventListener("change", (e) => {
    const file = e.target.files[0]; if (!file) return;
    loadFileImage(file, (img) => {
      const p = getPlatformData(), hash = getSimpleImageHash(img), dup = p.marketItems.some((x) => x.hash === hash);
      state.pendingSellEval = { hash, dup, imgSrc: img.src };
      const box = document.getElementById("sell-judge-box");
      if (box) { box.hidden = false; box.className = "judge-box" + (dup ? " warn" : ""); box.innerHTML = dup ? `<strong>Duplicate Detected:</strong> Already listed.` : `<strong>Ready to publish</strong> (${img.width}×${img.height} px)`; }
    });
  });

  document.getElementById("sell-design-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("sell-title").value.trim(), category = document.getElementById("sell-cat").value;
    const guild = document.getElementById("sell-guild")?.value || "art", price = Math.max(0, parseInt(document.getElementById("sell-price").value, 10) || 0);
    const copies = Math.max(0, parseInt(document.getElementById("sell-copies").value, 10) || 0);
    if (price > 0 && !requireSellerMembership()) return;
    if (!(await consumeDailyCredits(1, "Publish Design"))) return;
    if (!document.getElementById("sell-copyright-chk").checked) { alert("Confirm copyright checkbox."); return; }
    if (!state.pendingSellEval) { alert("Pick an image first."); return; }
    if (state.pendingSellEval.dup) { alert("Duplicate artwork rejected!"); return; }
    const safe = safeImgUrl(state.pendingSellEval.imgSrc); if (!safe) { alert("Invalid image format."); return; }
    const p = getPlatformData();
    const newItem = { id: uid("mkt_"), title, category, guild, seller: state.user, price, maxCopies: copies, remaining: copies, hash: state.pendingSellEval.hash, imgSrc: safe };
    p.marketItems.unshift(newItem); p.transactions.unshift(`@${state.user} listed "${title}" (${price} Crowns)`);
    savePlatformData(p); pushCommunityActionToCloud("publishDesign", newItem);
    state.pendingSellEval = null; const sjb = document.getElementById("sell-judge-box"); if (sjb) sjb.hidden = true;
    e.target.reset(); updateSellFormPreview(); syncWalletUI(); renderMarketGrid(); renderPackPicker();
  });

  function renderMarketGrid() {
    const grid = document.getElementById("market-grid"); if (!grid) return; grid.innerHTML = "";
    const platform = getPlatformData(), userRec = getCurrentUserRecord(), owned = userRec ? userRec.ownedItems : [], q = state.marketSearch || "";
    const customOfficials = platform.officialCatalog.filter((o) => !o.isBuiltin && o.imgSrc).map((o) => ({
      id: o.id, title: o.name, category: "Official", guild: o.guild || "art", seller: "Official", isOfficial: true,
      price: o.price, maxCopies: o.maxCopies, remaining: o.remaining, imgSrc: o.imgSrc,
    }));
    const list = [...customOfficials, ...platform.marketItems]
      .filter((it) => (state.designGuildFilter === "all" || !it.guild || it.guild === state.designGuildFilter) && (!q || it.title.toLowerCase().includes(q) || it.seller.toLowerCase().includes(q)))
      .sort((a, b) => (isMarked(b.id) ? 1 : 0) - (isMarked(a.id) ? 1 : 0));
    if (!list.length) {
      if (typeof window.buildConfusedEmptyState === "function") grid.appendChild(window.buildConfusedEmptyState(q || state.designGuildFilter, () => { if (typeof window.setMarketSearch === "function") window.setMarketSearch(""); renderMarketGrid(); }));
      else grid.innerHTML = `<div class="muted small">No designs found.</div>`;
      return;
    }
    list.forEach((item) => {
      const safe = safeImgUrl(item.imgSrc);
      const marked = isMarked(item.id), isCreator = !item.isOfficial && item.seller === state.user, isOwned = isCreator || owned.includes(item.id), isSoldOut = item.maxCopies > 0 && item.remaining <= 0;
      const card = document.createElement("div"); card.className = "element-tile" + (isOwned ? "" : " locked") + (marked ? " owner-marked-card" : "");
      const imgEl = document.createElement("img"); imgEl.src = safe;
      const label = document.createElement("span"); label.textContent = item.title;
      const meta = document.createElement("small"); meta.className = "muted"; meta.style.fontSize = "0.66rem";
      meta.innerHTML = item.isOfficial
        ? `<span class="official-badge">Official</span>${item.maxCopies > 0 ? ` • ${Number(item.remaining)}/${Number(item.maxCopies)}` : ""}`
        : `${escHtml(item.category)} • @${escHtml(item.seller)}${item.maxCopies > 0 ? ` • ${Number(item.remaining)}/${Number(item.maxCopies)}` : ""}`;
      card.append(imgEl, label);
      if (marked) { const mb = document.createElement("div"); mb.className = "marked-badge"; mb.textContent = "Owner's Pick"; card.appendChild(mb); }
      const badge = document.createElement("div"); badge.className = "price-badge" + (isOwned ? " owned" : "");
      badge.innerHTML = isCreator ? "YOURS" : isOwned ? "OWNED" : isSoldOut ? "SOLD OUT" : item.price === 0 ? "FREE" : `${COIN_HTML} ${Number(item.price) || 0}`;
      const actions = document.createElement("div"); actions.className = "btn-row"; actions.style.width = "100%";
      const buyBtn = document.createElement("button"); buyBtn.className = "btn btn-mini" + (isOwned ? " active" : "");
      buyBtn.innerHTML = isOwned ? "Use" : isSoldOut ? "Out" : item.price === 0 ? "Free" : `Buy ${Number(item.price) || 0}`;
      buyBtn.disabled = !isOwned && isSoldOut;
      buyBtn.addEventListener("click", () => {
        if (!isOwned) {
          const taxPct = platform.taxPercent ?? 30, tax = item.price > 0 ? Math.max(1, Math.round(item.price * (taxPct / 100))) : 0;
          const msg = item.isOfficial ? `Buy Official "${item.title}" for ${item.price} Crowns?` : `Buy "${item.title}" by @${item.seller} for ${item.price} Crowns?\n(Creator Earned: ${item.price - tax} • Tax: ${tax})\n\nAll digital purchases are final once delivered.`;
          if (item.price > 0 && !confirm(msg)) return;
          if (!purchaseWithStickers({ price: item.price, sellerUsername: item.isOfficial ? null : item.seller, itemId: item.id, label: item.title, isOfficial: !!item.isOfficial, extraImgObj: { id: item.id, title: item.title, imgSrc: safe }, cat: "designs" })) return;
          if (item.maxCopies > 0) { const p = getPlatformData(), arr = item.isOfficial ? p.officialCatalog : p.marketItems, t = arr.find((x) => x.id === item.id); if (t && t.remaining > 0) { t.remaining--; savePlatformData(p); pushCommunityActionToCloud("decrementStock", { isOfficial: !!item.isOfficial, itemId: item.id }); } }
          renderMarketGrid(); return;
        }
        if (!state.meas.objDims) { alert("Open My Space -> HandScale to measure an object first."); return; }
        if (safe) { const img = new Image(); img.onload = () => { showView("studio"); addImageLayer(img, item.title, null, true); }; img.src = safe; }
      });
      actions.appendChild(buyBtn);
      if (isCreator && typeof window.getHubData === "function") {
        const spotBtn = document.createElement("button"); spotBtn.className = "btn btn-mini-accent"; spotBtn.innerHTML = uiIcon("star"); spotBtn.title = "Spotlight for 25 Crowns";
        spotBtn.addEventListener("click", () => {
          if (!confirm(`Feature "${item.title}" for 25 Crowns?`)) return;
          if (!purchaseWithStickers({ price: 25, sellerUsername: null, itemId: null, label: `Spotlight: ${item.title}`, isOfficial: true })) return;
          const h = window.getHubData(); if (!h.spotlights) h.spotlights = []; h.spotlights.unshift({ title: item.title, seller: state.user, guild: item.guild || "art" });
          window.saveHubData(h); if (typeof window.onHubViewChange === "function") window.onHubViewChange("sellers");
        });
        actions.appendChild(spotBtn);
      } else if (!item.isOfficial) {
        const repBtn = document.createElement("button"); repBtn.className = "btn btn-mini btn-danger-mini"; repBtn.innerHTML = uiIcon("alert"); repBtn.title = "Report";
        repBtn.addEventListener("click", () => alert(`Reported "${item.title}" for copyright review.`)); actions.appendChild(repBtn);
      }
      card.append(meta, badge, actions); grid.appendChild(card);
    });
  }

  function renderPackPicker() {
    const picker = document.getElementById("pack-design-picker"), p = getPlatformData(); if (!picker) return; picker.innerHTML = "";
    const mine = p.marketItems.filter((x) => x.seller === state.user);
    if (!mine.length) { picker.innerHTML = `<span class="muted small">Publish 3+ designs first.</span>`; document.getElementById("pack-picker-count").textContent = "0"; return; }
    mine.forEach((it) => {
      const row = document.createElement("label"); row.className = "pack-pick-item";
      const cb = document.createElement("input"); cb.type = "checkbox"; cb.value = it.id;
      cb.addEventListener("change", () => { if (picker.querySelectorAll("input:checked").length > 5) { cb.checked = false; alert("Max 5 per Pack."); } document.getElementById("pack-picker-count").textContent = picker.querySelectorAll("input:checked").length; });
      row.append(cb, document.createTextNode(`${it.title} (${it.price} Crowns)`)); picker.appendChild(row);
    });
    document.getElementById("pack-picker-count").textContent = "0";
  }
  document.getElementById("create-pack-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!requireSellerMembership()) return;
    if (!(await consumeDailyCredits(1, "Create Pack"))) return;
    const title = document.getElementById("pack-title").value.trim(), price = Math.max(5, parseInt(document.getElementById("pack-price").value, 10) || 45);
    const picked = Array.from(document.querySelectorAll("#pack-design-picker input:checked")).map((i) => i.value);
    if (picked.length < 3 || picked.length > 5) { alert("Pick 3 to 5 designs."); return; }
    const p = getPlatformData(), newPack = { id: uid("pack_"), title, seller: state.user, price, itemIds: picked };
    p.packs.unshift(newPack); p.transactions.unshift(`@${state.user} created Pack "${title}" (${price} Crowns)`);
    savePlatformData(p); pushCommunityActionToCloud("publishPack", newPack);
    e.target.reset(); renderPackPicker(); renderPacksGrid(); syncWalletUI();
  });
  function renderPacksGrid() {
    const grid = document.getElementById("packs-grid"), p = getPlatformData(); if (!grid) return; grid.innerHTML = "";
    [...p.packs].sort((a, b) => (isMarked(b.id) ? 1 : 0) - (isMarked(a.id) ? 1 : 0)).forEach((pack) => {
      const marked = isMarked(pack.id), items = pack.itemIds.map((id) => p.marketItems.find((m) => m.id === id)).filter(Boolean);
      const card = document.createElement("div"); card.className = "pack-card" + (marked ? " owner-marked-card" : "");
      card.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;"><strong>${escHtml(pack.title)}</strong>${marked ? `<span class="marked-badge">Owner's Pick</span>` : ""}</div><small class="muted">By @${escHtml(pack.seller)} • ${items.length} Designs</small>`;
      const btn = document.createElement("button"); btn.className = "btn btn-secondary btn-full";
      btn.innerHTML = pack.seller === state.user ? `Preview (${items.length} Cards)` : `Open Pack • ${COIN_HTML} ${Number(pack.price) || 0}`;
      btn.addEventListener("click", () => {
        if (pack.seller !== state.user) {
          const taxPct = p.taxPercent ?? 30, tax = Math.max(1, Math.round(pack.price * (taxPct / 100)));
          if (!confirm(`Open Pack "${pack.title}" for ${pack.price} Crowns?\n(Creator Earned: ${pack.price - tax} • Tax: ${tax})\n\nAll digital purchases are final once delivered.`)) return;
          if (!purchaseWithStickers({ price: pack.price, sellerUsername: pack.seller, itemId: pack.id, label: `Pack: ${pack.title}`, cat: "designs" })) return;
        }
        const users = getUsers(), buyer = ensureUserFields(users[state.user]);
        items.forEach((it) => { if (!buyer.ownedItems.includes(it.id)) buyer.ownedItems.push(it.id); if (!buyer.ownedImages.some((x) => x.id === it.id)) buyer.ownedImages.push({ id: it.id, title: it.title, imgSrc: safeImgUrl(it.imgSrc) }); });
        saveUsers(users); showPackRevealModal(pack.title, items);
      });
      card.appendChild(btn); grid.appendChild(card);
    });
  }
  function showPackRevealModal(title, items) {
    document.getElementById("pack-reveal-title").textContent = `Opened "${title}"`;
    const box = document.getElementById("pack-reveal-cards"); box.innerHTML = "";
    items.forEach((it) => { const safe = safeImgUrl(it.imgSrc); const t = document.createElement("div"); t.className = "element-tile"; t.innerHTML = `<img src="${escHtml(safe)}" /><span>${escHtml(it.title)}</span>`; box.appendChild(t); });
    document.getElementById("pack-reveal-modal").hidden = false;
  }
  document.getElementById("close-pack-modal")?.addEventListener("click", () => { document.getElementById("pack-reveal-modal").hidden = true; });
  document.getElementById("go-studio-from-pack")?.addEventListener("click", () => {
    document.getElementById("pack-reveal-modal").hidden = true;
    if (!state.meas.objDims) { alert("Open My Space -> HandScale to measure an object first."); return; }
    showView("studio");
  });

  /* DESIGN-STYLE CUSTOM AI */
  function renderAIList() {
    const list = document.getElementById("ai-list"), p = getPlatformData(); if (!list) return; list.innerHTML = "";
    if (!state.studio.selectedAiId && p.customAIs.length > 0) state.studio.selectedAiId = p.customAIs[0].id;
    p.customAIs.forEach((ai) => {
      const card = document.createElement("div"); card.className = "ai-card" + (ai.id === state.studio.selectedAiId ? " selected" : "");
      card.innerHTML = `<div class="ai-card-info"><strong>${escHtml(ai.name)}</strong><small>@${escHtml(ai.seller)} • ${escHtml(ai.desc)}</small></div><div class="price-badge">${ai.seller === state.user ? "YOUR AI" : `${COIN_HTML} ${Number(ai.price) || 0}`}</div>`;
      card.addEventListener("click", () => { state.studio.selectedAiId = ai.id; renderAIList(); }); list.appendChild(card);
    });
  }
  function sampleObjectSurfaceBrightness() {
    if (!state.studio.image || !studioCanvas) return 128; let cx = studioCanvas.width / 2, cy = studioCanvas.height / 2;
    if (state.studio.figurePoints && state.studio.figurePoints.length >= 3) { const b = getPolygonBounds(state.studio.figurePoints); cx = b.minX + b.w / 2; cy = b.minY + b.h / 2; }
    try {
      const tmp = document.createElement("canvas"); tmp.width = studioCanvas.width; tmp.height = studioCanvas.height; const tctx = tmp.getContext("2d"); tctx.drawImage(state.studio.image, 0, 0, tmp.width, tmp.height);
      const d = tctx.getImageData(Math.max(0, cx - 20), Math.max(0, cy - 20), 40, 40).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; return s / (d.length / 4);
    } catch { return 128; }
  }
  function generateAdaptiveAIArtwork(ai, promptText, surfaceLum) {
    const isDark = surfaceLum < 128, c = document.createElement("canvas"); c.width = 360; c.height = 360; const ctx = c.getContext("2d");
    const pal = ({ "cyber-neon": isDark ? { bg:"rgba(15,23,42,0.92)",border:"#22d3ee",accent:"#f472b6",text:"#f8fafc"} : {bg:"rgba(9,13,22,0.95)",border:"#6366f1",accent:"#38bdf8",text:"#f8fafc"}, "kawaii-pastel":{bg:"#fdf2f8",border:"#f472b6",accent:"#a855f7",text:"#831843"}, "retro-meme":{bg:"#fef08a",border:"#f97316",accent:"#dc2626",text:"#0f172a"}, "royal-gold":{bg:"#1e1b4b",border:"#facc15",accent:"#f59e0b",text:"#fef08a"} })[ai.style] || { bg:"rgba(15,23,42,0.92)",border:"#22d3ee",accent:"#f472b6",text:"#f8fafc" };
    ctx.fillStyle = pal.bg; ctx.strokeStyle = pal.border; ctx.lineWidth = 10;
    if (ai.style === "kawaii-pastel") { ctx.beginPath(); ctx.arc(180, 180, 152, 0, Math.PI * 2); } else ctx.roundRect(24, 24, 312, 312, 42);
    ctx.fill(); ctx.stroke(); ctx.strokeStyle = pal.accent; ctx.lineWidth = 3; ctx.setLineDash([10, 7]); ctx.beginPath(); ctx.arc(180, 165, 112, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    const p = promptText.toLowerCase(); let mark = "CREATE";
    if (p.includes("cat")) mark = "CAT"; else if (p.includes("dog")) mark = "DOG"; else if (p.includes("dragon")) mark = "DRAGON"; else if (p.includes("duck")) mark = "DUCK"; else if (p.includes("fire")) mark = "BLAZE"; else if (p.includes("space")) mark = "ORBIT"; else if (p.includes("crown")) mark = "CROWN";
    ctx.fillStyle = pal.accent; ctx.font = "900 44px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(mark, 180, 155);
    ctx.fillStyle = pal.text; ctx.font = "900 24px Impact, system-ui"; ctx.fillText(promptText.toUpperCase().slice(0, 18), 180, 276, 260);
    ctx.fillStyle = pal.accent; ctx.font = "bold 12px system-ui"; ctx.fillText(`AI BY @${ai.seller.toUpperCase()}`, 180, 310);
    return c.toDataURL("image/png");
  }
  document.getElementById("ai-generate-btn")?.addEventListener("click", async () => {
    if (!(await consumeDailyCredits(2, "AI Design Generate"))) return;
    const p = getPlatformData(), ai = p.customAIs.find((x) => x.id === state.studio.selectedAiId); if (!ai) return;
    const promptText = document.getElementById("ai-prompt-input").value.trim() || "cool cat", statusEl = document.getElementById("ai-status-msg");
    if (ai.seller !== state.user) {
      const tax = Math.max(1, Math.round(ai.price * ((p.taxPercent ?? 30) / 100)));
      if (!confirm(`Generate with "${ai.name}" by @${ai.seller} for ${ai.price} Crowns?\n(Creator: ${ai.price - tax} • Tax: ${tax})`)) return;
      if (!purchaseWithStickers({ price: ai.price, sellerUsername: ai.seller, itemId: null, label: `AI: ${ai.name}`, cat: "bots" })) return;
    }
    const url = generateAdaptiveAIArtwork(ai, promptText, sampleObjectSurfaceBrightness()), aiObj = { id: uid("aiart_"), title: `${ai.name}: ${promptText}`, imgSrc: url };
    const users = getUsers(), buyer = ensureUserFields(users[state.user]); buyer.ownedImages.push(aiObj); saveUsers(users);
    if (statusEl) { statusEl.textContent = `Generated & saved to your Collection.`; statusEl.style.color = "#4ade80"; }
    if (state.meas.objDims) { const img = new Image(); img.onload = () => { showView("studio"); addImageLayer(img, aiObj.title, null, true); }; img.src = url; }
  });
  document.getElementById("publish-ai-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!requireSellerMembership()) return;
    if (!(await consumeDailyCredits(1, "Launch Design AI"))) return;
    const name = document.getElementById("pub-ai-name").value.trim(), style = document.getElementById("pub-ai-style").value;
    const price = Math.max(10, parseInt(document.getElementById("pub-ai-price").value, 10) || 30); if (!name) return;
    const p = getPlatformData(), newAi = { id: uid("ai_"), name, seller: state.user, style, price, desc: `Custom ${style.replace("-", " ")} AI.` };
    p.customAIs.unshift(newAi); p.transactions.unshift(`@${state.user} launched Design AI "${name}" (${price} Crowns)`);
    savePlatformData(p); pushCommunityActionToCloud("publishAI", newAi);
    state.studio.selectedAiId = newAi.id; syncWalletUI(); renderAIList(); e.target.reset();
  });

  /* OWNER VAULT */
  let _ownerTapCount = 0, _ownerTapTimer = null;
  function isOwnerEmailMatch() {
    if (!state.user) return false;
    const p = getPlatformData(), targetEmail = (OWNER_EMAIL || p.mainOwnerEmail || "").trim().toLowerCase();
    if (!targetEmail) return false;
    return (state.email || "").trim().toLowerCase() === targetEmail;
  }
  function syncOwnerNavVisibility() {
    const isOwner = isOwnerEmailMatch();
    const btn = document.getElementById("nav-owner-btn"), mobBtn = document.getElementById("mob-owner-btn");
    if (btn) btn.hidden = !isOwner; if (mobBtn) mobBtn.hidden = !isOwner;
  }
  function triggerSecretOwnerEntry() {
    if (!state.user) return; const p = getPlatformData();
    if (OWNER_EMAIL && !isOwnerEmailMatch()) return;
    if (!OWNER_EMAIL && p.mainOwnerEmail && !isOwnerEmailMatch()) return;
    _ownerSetupTriggered = true; showView("owner");
  }
  document.querySelector(".brand-badge")?.addEventListener("click", () => { _ownerTapCount++; clearTimeout(_ownerTapTimer); _ownerTapTimer = setTimeout(() => { _ownerTapCount = 0; }, 2000); if (_ownerTapCount >= 5) { _ownerTapCount = 0; triggerSecretOwnerEntry(); } });
  document.addEventListener("keydown", (e) => { if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "o") { e.preventDefault(); triggerSecretOwnerEntry(); } });

  function refreshOwnerView() {
    syncOwnerNavVisibility(); const p = getPlatformData();
    const allowed = isOwnerEmailMatch() || (!OWNER_EMAIL && !p.mainOwnerEmail && _ownerSetupTriggered);
    const deniedBox = document.getElementById("owner-denied-box"), lockBox = document.getElementById("owner-lock-box"), dashBox = document.getElementById("owner-dashboard");
    if (deniedBox) deniedBox.hidden = allowed;
    if (!allowed) { if (lockBox) lockBox.hidden = true; if (dashBox) dashBox.hidden = true; addAuditLog(`Blocked unauthorized vault view by @${state.user}`); return; }
    if (lockBox) lockBox.hidden = _ownerUnlocked; if (dashBox) dashBox.hidden = !_ownerUnlocked;
    if (!_ownerUnlocked) return;
    document.getElementById("eco-stage-badge").textContent = "Locked (Sandbox)";
    const finBtn = document.getElementById("toggle-eco-stage-btn");
    finBtn.textContent = "Real-Money Locked (Server Ledger Required)"; finBtn.className = "btn btn-full btn-outline";
    const payLockBadge = document.getElementById("stage-lock-payouts-badge"); if (payLockBadge) payLockBadge.hidden = false;
    document.getElementById("acc1-label").value = p.acc1Label; document.getElementById("acc2-label").value = p.acc2Label;
    document.getElementById("split-acc1-pct").value = p.taxPercent; document.getElementById("split-acc2-pct").value = 100 - p.taxPercent;
    document.getElementById("acc1-stat-lbl").textContent = `${p.acc1Label.split("@")[0]} (${p.taxPercent}%)`;
    document.getElementById("acc2-stat-lbl").textContent = `${p.acc2Label.split("@")[0]} (${100 - p.taxPercent}%)`;
    document.getElementById("acc1-bal").innerHTML = `${Number(p.acc1Balance) || 0} ${COIN_HTML}`;
    document.getElementById("acc2-bal").innerHTML = `${Number(p.acc2Balance) || 0} ${COIN_HTML}`;
    renderOwnerAdsList(); renderOwnerCuratorList(); renderOwnerPayoutQueue(); renderOwnerCatalog(); renderOwnerAuditLog();
  }

  function renderOwnerAdsList() {
    const p = getPlatformData(), revEl = document.getElementById("owner-ad-rev-badge"), list = document.getElementById("owner-ads-list");
    if (revEl) revEl.innerHTML = `${Number(p.adRevenueCrowns) || 0} ${COIN_HTML} Earned`;
    if (!list) return; list.innerHTML = "";
    if (!p.ads.length) { list.innerHTML = `<div class="muted small">No targeted ads launched yet.</div>`; return; }
    p.ads.forEach((ad) => {
      const row = document.createElement("div"); row.className = "owner-item-row";
      row.innerHTML = `<div><strong>${escHtml(ad.title)}</strong> by @${escHtml(ad.creator)} • <strong>${Number(ad.pricePaid) || 0} Crowns</strong><br/><small class="muted">Status: ${escHtml(ad.status)} • Views: ${Number(ad.impressions) || 0}/${Number(ad.maxImpressions) || 0} • Clicks: ${Number(ad.clicks) || 0}</small></div>`;
      const ctrls = document.createElement("div"); ctrls.className = "owner-item-controls";
      const tog = document.createElement("button"); tog.className = "btn btn-mini active"; tog.textContent = ad.status === "active" ? "Pause" : "Resume";
      tog.addEventListener("click", () => { const plat = getPlatformData(), t = plat.ads.find((x) => x.id === ad.id); if (t) { t.status = t.status === "active" ? "paused" : "active"; savePlatformData(plat); pushOwnerPlatformToCloud(plat); refreshOwnerView(); } });
      const del = document.createElement("button"); del.className = "btn btn-mini btn-danger-mini"; del.innerHTML = uiIcon("trash");
      del.addEventListener("click", () => { const plat = getPlatformData(); plat.ads = plat.ads.filter((x) => x.id !== ad.id); savePlatformData(plat); pushOwnerPlatformToCloud(plat); refreshOwnerView(); });
      ctrls.append(tog, del); row.appendChild(ctrls); list.appendChild(row);
    });
  }

  function renderOwnerCuratorList() {
    const list = document.getElementById("owner-curator-list"); if (!list) return; list.innerHTML = "";
    const p = getPlatformData(), h = typeof window.getHubData === "function" ? window.getHubData() : { bots: [], articles: [], apps: [] };
    const s = typeof window.getServersData === "function" ? window.getServersData() : { servers: [] };
    const allItems = [
      ...p.officialCatalog.map((x) => ({ id: x.id, label: x.name, sub: "Official" })),
      ...p.marketItems.map((x) => ({ id: x.id, label: x.title, sub: `Design by @${x.seller}` })),
      ...p.packs.map((x) => ({ id: x.id, label: x.title, sub: `Pack by @${x.seller}` })),
      ...h.bots.map((x) => ({ id: x.id, label: x.name, sub: `Bot by @${x.creator}` })),
      ...h.articles.map((x) => ({ id: x.id, label: x.title, sub: `Issue by @${x.author}` })),
      ...h.apps.map((x) => ({ id: x.id, label: x.title, sub: `App by @${x.creator}` })),
      ...s.servers.map((x) => ({ id: x.id, label: x.name, sub: `Guild by @${x.owner}` })),
    ];
    allItems.forEach((it) => {
      const marked = isMarked(it.id), row = document.createElement("div"); row.className = "owner-item-row" + (marked ? " owner-marked-card" : "");
      row.innerHTML = `<div><strong>${escHtml(it.label)}</strong> <small class="muted">(${escHtml(it.sub)})</small></div>`;
      const btn = document.createElement("button"); btn.className = "btn btn-mini " + (marked ? "active" : ""); btn.textContent = marked ? "Marked (Remove)" : "Mark Visible";
      btn.addEventListener("click", () => {
        const plat = getPlatformData(); if (!Array.isArray(plat.markedItemIds)) plat.markedItemIds = [];
        if (plat.markedItemIds.includes(it.id)) plat.markedItemIds = plat.markedItemIds.filter((x) => x !== it.id); else plat.markedItemIds.unshift(it.id);
        savePlatformData(plat); pushOwnerPlatformToCloud(plat); addAuditLog(`${marked ? "Removed" : "Added"} mark on "${it.label}"`); renderOwnerCuratorList();
      });
      row.appendChild(btn); list.appendChild(row);
    });
  }

  document.getElementById("toggle-eco-stage-btn")?.addEventListener("click", () => alert("Real-money features remain locked until balances, atomic purchases, Razorpay webhooks, payouts & guardian KYC are ready."));

  document.getElementById("owner-pass-form")?.addEventListener("submit", async (e) => {
    e.preventDefault(); const msg = document.getElementById("owner-lock-msg");
    if (Date.now() < _ownerLockUntil) { msg.textContent = "Too many attempts. Wait 15 minutes."; msg.style.color = "#ff453a"; return; }
    const pass = document.getElementById("owner-pass-input").value, email = (state.email || "").toLowerCase();
    if (!state.verified || !state.sessionToken) { msg.textContent = "Sign in with your verified email session first."; msg.style.color = "#ff453a"; return; }
    try {
      const res = await fetch("/api/owner-auth", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${state.sessionToken}` }, body: JSON.stringify({ passcode: pass }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok && data.ownerToken) {
        _ownerUnlocked = true; _ownerToken = data.ownerToken; _ownerAttempts = 0; _ownerSetupTriggered = false;
        const p = getPlatformData(); p.mainOwnerEmail = email; savePlatformData(p);
        await syncFromCloud(); addAuditLog(`Owner unlocked via Cloudflare (${data.role})`);
        document.getElementById("owner-pass-input").value = ""; msg.textContent = ""; syncOwnerNavVisibility(); refreshOwnerView(); return;
      }
      if (isLocalhost() && (res.status === 404 || res.status === 405)) {
        if (!pass || pass.length < 4) { msg.textContent = "Enter passcode (4+ chars) for local preview."; msg.style.color = "#ff453a"; return; }
        const p = getPlatformData(); if (OWNER_EMAIL && email !== OWNER_EMAIL.toLowerCase()) { msg.textContent = "Wrong Email ID."; msg.style.color = "#ff453a"; return; }
        p.mainOwnerEmail = OWNER_EMAIL ? OWNER_EMAIL.toLowerCase() : email; savePlatformData(p);
        _ownerUnlocked = true; _ownerToken = "LOCAL_OWNER"; _ownerAttempts = 0; _ownerSetupTriggered = false;
        document.getElementById("owner-pass-input").value = ""; msg.textContent = ""; syncOwnerNavVisibility(); refreshOwnerView(); return;
      }
      _ownerAttempts++; if (_ownerAttempts >= 5) { _ownerLockUntil = Date.now() + 15 * 60 * 1000; _ownerAttempts = 0; }
      msg.textContent = data.error || "Invalid Owner Passcode!"; msg.style.color = "#ff453a";
    } catch (err) { msg.textContent = "Auth error: " + err.message; msg.style.color = "#ff453a"; }
  });
  document.getElementById("owner-lock-btn")?.addEventListener("click", () => { _ownerUnlocked = false; _ownerToken = null; addAuditLog("Owner locked vault."); refreshOwnerView(); });
  document.getElementById("split-acc1-pct")?.addEventListener("input", (e) => { document.getElementById("split-acc2-pct").value = 100 - Math.max(0, Math.min(90, parseInt(e.target.value || "30", 10))); });
  document.getElementById("split-config-form")?.addEventListener("submit", (e) => {
    e.preventDefault(); if (!_ownerUnlocked) return;
    const p = getPlatformData(), pct = Math.max(0, Math.min(90, parseInt(document.getElementById("split-acc1-pct").value, 10) || 30));
    p.acc1Label = document.getElementById("acc1-label").value.trim() || "tax-vault@stickore.app"; p.acc2Label = document.getElementById("acc2-label").value.trim() || "business-payout@stickore.app";
    p.taxPercent = pct; savePlatformData(p); pushOwnerPlatformToCloud(p); updateSellFormPreview(); refreshOwnerView();
  });

  document.getElementById("sd-sample-manifest-btn")?.addEventListener("click", () => {
    downloadBlob(new Blob([JSON.stringify({ dropName: "Sunday Drop #1", items: [{ title: "Grid Theme Kit", type: "css", price: 30, guild: "brand", desc: "Glass CSS variables." }, { title: "Study Rules", type: "json", price: 10, guild: "ai", desc: "10 bot rules." }] }, null, 2)], { type: "application/json" }), "drops.json");
  });
  document.getElementById("sd-manifest-file")?.addEventListener("change", (e) => {
    const f = e.target.files[0]; if (!f) return; const r = new FileReader();
    r.onload = (ev) => { try { const j = JSON.parse(ev.target.result); _pendingManifestItems = Array.isArray(j.items) ? j.items : []; alert(`Loaded ${_pendingManifestItems.length} manifest items.`); } catch { alert("Invalid drops.json"); } };
    r.readAsText(f);
  });
  document.getElementById("sunday-drop-form")?.addEventListener("submit", async (e) => {
    e.preventDefault(); if (!_ownerUnlocked) return;
    const license = document.getElementById("sd-license").value, hrs = parseInt(document.getElementById("sd-countdown-hrs").value || "0", 10), slots = parseInt(document.getElementById("sd-commission-slots").value || "0", 10);
    const files = Array.from(document.getElementById("sd-batch-files").files || []), countdown = hrs > 0 ? `${hrs}h Drop` : "";
    const p = getPlatformData(), h = typeof window.getHubData === "function" ? window.getHubData() : null; let added = 0;
    if (_pendingManifestItems.length && h) {
      _pendingManifestItems.forEach((it) => { h.apps.unshift({ id: uid("sd_"), title: it.title, creator: "Official", guild: it.guild || "web", tag: (it.type || "Kit").toUpperCase(), price: it.price || 0, desc: `${it.desc || ""} [${license}${countdown ? " • " + countdown : ""}]`, isOfficial: true, upvotes: 1, comments: [] }); added++; });
      _pendingManifestItems = [];
    }
    for (const file of files) {
      const ext = file.name.split(".").pop().toLowerCase(), base = file.name.replace(/\.[^.]+$/, "");
      const dataUrl = await new Promise((res) => { const fr = new FileReader(); fr.onload = (ev) => res(ev.target.result); fr.readAsDataURL(file); });
      if (["png", "jpg", "jpeg", "webp"].includes(ext)) { const safe = safeImgUrl(dataUrl); if (safe) { p.officialCatalog.unshift({ id: uid("sd_"), name: base, price: 30, maxCopies: 0, remaining: 0, isBuiltin: false, isOfficial: true, license, countdown, imgSrc: safe }); added++; } }
      else if (h) { const safeDl = safeDownloadUrl(dataUrl); if (safeDl) { h.apps.unshift({ id: uid("sd_"), title: base, creator: "Official", guild: "web", tag: ext.toUpperCase(), price: 25, desc: `Sunday Drop (${license}${countdown ? " • " + countdown : ""}${slots ? ` • ${slots} Slots` : ""})`, fileUrl: safeDl, fileName: file.name, isOfficial: true, upvotes: 1, comments: [] }); added++; } }
    }
    if (h) window.saveHubData(h); p.transactions.unshift(`Sunday Drop (${added} Official items)`);
    savePlatformData(p); pushOwnerPlatformToCloud(p); e.target.reset(); refreshOwnerView(); syncWalletUI(); alert(`Launched Sunday Drop with ${added} items!`);
  });

  function renderOwnerPayoutQueue() {
    const qEl = document.getElementById("owner-payout-queue"), p = getPlatformData(); if (!qEl) return; qEl.innerHTML = "";
    if (!p.payoutRequests.length) { qEl.innerHTML = `<div class="muted small">No DevEx cash-out requests yet.</div>`; return; }
    p.payoutRequests.forEach((req) => {
      const row = document.createElement("div"); row.className = "owner-item-row";
      row.innerHTML = `<div><strong>@${escHtml(req.username)}</strong> • ${Number(req.crowns) || 0} Crowns (Net ₹${escHtml(req.netInr)})<br/><small class="muted">To: ${escHtml(req.dest)} • Status: <strong>${escHtml(req.status)}</strong></small></div><span class="price-badge owned">${escHtml(req.status)}</span>`;
      qEl.appendChild(row);
    });
  }

  document.getElementById("owner-upload-form")?.addEventListener("submit", (e) => {
    e.preventDefault(); if (!_ownerUnlocked) return;
    const title = document.getElementById("own-title").value.trim(), price = Math.max(0, parseInt(document.getElementById("own-price").value, 10) || 0), copies = Math.max(0, parseInt(document.getElementById("own-copies").value, 10) || 0), file = document.getElementById("own-file").files[0];
    if (!title || !file) return;
    loadFileImage(file, (img) => {
      const safe = safeImgUrl(img.src); if (!safe) return;
      const p = getPlatformData(); p.officialCatalog.unshift({ id: uid("off_"), name: title, price, maxCopies: copies, remaining: copies, isBuiltin: false, isOfficial: true, imgSrc: safe });
      p.transactions.unshift(`Official "${title}" published (${price} Crowns)`); savePlatformData(p); pushOwnerPlatformToCloud(p);
      e.target.reset(); refreshOwnerView(); syncWalletUI();
    });
  });

  function renderOwnerCatalog() {
    const list = document.getElementById("owner-catalog-list"), p = getPlatformData(); if (!list) return; list.innerHTML = "";
    p.officialCatalog.forEach((item) => {
      const row = document.createElement("div"); row.className = "owner-item-row";
      row.innerHTML = `<div><strong>${escHtml(item.name)}</strong> <span class="official-badge">Official</span></div>`;
      const ctrls = document.createElement("div"); ctrls.className = "owner-item-controls";
      const pInp = document.createElement("input"); pInp.type = "number"; pInp.min = 0; pInp.value = item.price;
      const cInp = document.createElement("input"); cInp.type = "number"; cInp.min = 0; cInp.value = item.remaining;
      const saveBtn = document.createElement("button"); saveBtn.className = "btn btn-mini active"; saveBtn.textContent = "Save";
      saveBtn.addEventListener("click", () => {
        const plat = getPlatformData(), t = plat.officialCatalog.find((x) => x.id === item.id);
        if (t) { t.price = Math.max(0, parseInt(pInp.value, 10) || 0); t.remaining = Math.max(0, parseInt(cInp.value, 10) || 0); if (t.remaining > t.maxCopies) t.maxCopies = t.remaining; savePlatformData(plat); pushOwnerPlatformToCloud(plat); alert(`Updated "${t.name}"!`); renderOwnerCatalog(); }
      });
      const coinLbl = document.createElement("span"); coinLbl.innerHTML = COIN_HTML;
      ctrls.append(coinLbl, pInp, document.createTextNode("Stock:"), cInp, saveBtn);
      if (!item.isBuiltin) {
        const delBtn = document.createElement("button"); delBtn.className = "btn btn-mini btn-danger-mini"; delBtn.innerHTML = uiIcon("trash");
        delBtn.addEventListener("click", () => { const plat = getPlatformData(); plat.officialCatalog = plat.officialCatalog.filter((x) => x.id !== item.id); savePlatformData(plat); pushOwnerPlatformToCloud(plat); refreshOwnerView(); });
        ctrls.appendChild(delBtn);
      }
      row.append(ctrls); list.appendChild(row);
    });
  }
  function renderOwnerAuditLog() { const box = document.getElementById("owner-audit-log"); if (!box) return; box.innerHTML = ""; getPlatformData().auditLog.forEach((l) => { const d = document.createElement("div"); d.className = "tx-item"; d.textContent = l; box.appendChild(d); }); }

  /* STUDIO DRAWING, LAYERS, TRANSFORM & EXPORT */
  const paintSizeInput = document.getElementById("paint-size");
  paintSizeInput?.addEventListener("input", () => { document.getElementById("paint-size-val").textContent = paintSizeInput.value; });
  function getTargetPlaceCoords(dropPt) { if (dropPt) return dropPt; const o = getOrientedBox(state.meas.objLines); return o ? { x: o.cx, y: o.cy } : { x: studioCanvas.width / 2, y: studioCanvas.height / 2 }; }
  function addStickerLayer(stickerId, name, dropPt = null, autoFit = false) {
    const pos = getTargetPlaceCoords(dropPt), layer = { id: uid(), type: "sticker", stickerId, name, cx: pos.x, cy: pos.y, w: 130, h: 130, rotation: 0, opacity: 1, blendMode: "source-over", stickerBorder: false, clipToFigure: false, popStart: performance.now() };
    state.studio.layers.push(layer); state.studio.selectedId = layer.id; setStudioTool("select");
    if (state.studio.figurePoints && state.studio.figurePoints.length >= 3 && (dropPt ? pointInPolygon(dropPt.x, dropPt.y, state.studio.figurePoints) : autoFit)) fitLayerInFigure(layer);
    refreshLayersUI(); refreshSelectedPropsUI();
  }
  document.getElementById("add-text-btn")?.addEventListener("click", () => {
    const text = document.getElementById("new-text-input").value.trim() || "stickore!", color = document.getElementById("new-text-color").value, strokeColor = document.getElementById("new-text-stroke").value, fontFamily = document.getElementById("new-text-font").value;
    studioCtx.save(); studioCtx.font = `800 48px ${fontFamily}`; const mw = Math.max(80, studioCtx.measureText(text).width + 20); studioCtx.restore();
    const pos = getTargetPlaceCoords(null), layer = { id: uid(), type: "text", name: `Text: "${text}"`, text, color, strokeColor, fontFamily, cx: pos.x, cy: pos.y, w: mw, h: 64, rotation: 0, opacity: 1, blendMode: "source-over", stickerBorder: false, clipToFigure: false, popStart: performance.now() };
    state.studio.layers.push(layer); state.studio.selectedId = layer.id; setStudioTool("select"); refreshLayersUI(); refreshSelectedPropsUI();
  });
  document.getElementById("custom-art-upload")?.addEventListener("change", (e) => {
    const f = e.target.files[0]; if (!f) return;
    loadFileImage(f, (img) => { const item = { name: f.name.replace(/\.[^.]+$/, ""), img }; state.studio.customArtImages.push(item); renderCustomArtGallery(); addImageLayer(item.img, item.name, null, true); });
  });
  function renderCustomArtGallery() {
    const g = document.getElementById("custom-art-gallery"); if (!g) return; g.innerHTML = "";
    state.studio.customArtImages.forEach((it, idx) => {
      const safe = safeImgUrl(it.img.src), t = document.createElement("div"); t.className = "element-tile"; t.draggable = true; t.innerHTML = `<img src="${escHtml(safe)}" /><span>${escHtml(it.name)}</span>`; g.appendChild(t);
      t.addEventListener("dragstart", (e) => e.dataTransfer.setData("text/plain", JSON.stringify({ kind: "custom-img", idx })));
      t.addEventListener("click", () => addImageLayer(it.img, it.name, null, true));
    });
  }
  function addImageLayer(img, name, dropPt = null, autoFit = false) {
    const pos = getTargetPlaceCoords(dropPt), asp = img.width / Math.max(1, img.height), layer = { id: uid(), type: "image", name, img, aspect: asp, cx: pos.x, cy: pos.y, w: 140 * asp, h: 140, rotation: 0, opacity: 1, blendMode: "source-over", stickerBorder: false, clipToFigure: false, popStart: performance.now() };
    state.studio.layers.push(layer); state.studio.selectedId = layer.id; setStudioTool("select");
    if (state.studio.figurePoints && state.studio.figurePoints.length >= 3 && (dropPt ? pointInPolygon(dropPt.x, dropPt.y, state.studio.figurePoints) : autoFit)) fitLayerInFigure(layer);
    refreshLayersUI(); refreshSelectedPropsUI();
  }
  studioCanvas?.addEventListener("dragover", (e) => e.preventDefault());
  studioCanvas?.addEventListener("drop", (e) => {
    e.preventDefault(); if (!state.studio.image) return;
    try {
      const p = JSON.parse(e.dataTransfer.getData("text/plain")), pt = getCanvasCoords(studioCanvas, e);
      if (p.kind === "sticker") addStickerLayer(p.id, p.name, pt, false);
      else if (p.kind === "custom-img" && state.studio.customArtImages[p.idx]) addImageLayer(state.studio.customArtImages[p.idx].img, state.studio.customArtImages[p.idx].name, pt, false);
      else if (p.kind === "official-img" || p.kind === "owned-img") { const safe = safeImgUrl(p.item?.imgSrc); if (safe) { const img = new Image(); img.onload = () => addImageLayer(img, p.item.name || p.item.title, pt, false); img.src = safe; } }
    } catch {}
  });

  function getPolygonBounds(poly) { let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity; for (const p of poly) { if (p.x < minX) minX = p.x; if (p.y < minY) minY = p.y; if (p.x > maxX) maxX = p.x; if (p.y > maxY) maxY = p.y; } return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY }; }
  function pointInPolygon(px, py, poly) { let ins = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y; if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi) ins = !ins; } return ins; }
  function rectFitsInPolygon(cx, cy, w, h, poly) { const x0 = cx - w / 2, y0 = cy - h / 2; for (let ix = 0; ix <= 4; ix++) for (let iy = 0; iy <= 4; iy++) if (!pointInPolygon(x0 + (w * ix) / 4, y0 + (h * iy) / 4, poly)) return false; return true; }
  function fitAspectRectInPolygon(poly, aspect = 1) {
    const b = getPolygonBounds(poly); let best = null;
    for (let gx = 1; gx < 22; gx++) for (let gy = 1; gy < 22; gy++) {
      const cx = b.minX + (b.w * gx) / 22, cy = b.minY + (b.h * gy) / 22; if (!pointInPolygon(cx, cy, poly)) continue;
      let lo = 6, hi = Math.max(b.w, b.h), mw = 0;
      for (let it = 0; it < 12; it++) { const m = (lo + hi) / 2; if (rectFitsInPolygon(cx, cy, m, m / aspect, poly)) { mw = m; lo = m; } else hi = m; }
      if (!best || mw > best.w) best = { cx, cy, w: mw, h: mw / aspect };
    }
    if (!best || best.w < 14) { const w = Math.max(24, b.w * 0.72); best = { cx: b.minX + b.w / 2, cy: b.minY + b.h / 2, w, h: w / aspect }; }
    return best;
  }
  function fitLayerInFigure(l) { if (!state.studio.figurePoints || state.studio.figurePoints.length < 3) return; const f = fitAspectRectInPolygon(state.studio.figurePoints, l.w / Math.max(1, l.h)); l.cx = f.cx; l.cy = f.cy; l.w = f.w; l.h = f.h; l.rotation = 0; l.clipToFigure = true; l.popStart = performance.now(); }
  function finalizeFigure(pts) {
    state.studio.figurePoints = pts; state.studio.tempPoints = []; state.studio.liveRect = null;
    const fb = document.getElementById("figure-dims-box");
    if (fb && state.studio.cmPerPx) { const bb = getPolygonBounds(pts); fb.hidden = false; fb.classList.add("done"); fb.textContent = `Figure Zone: ${(bb.w * state.studio.cmPerPx).toFixed(1)} × ${(bb.h * state.studio.cmPerPx).toFixed(1)} cm`; }
    setStudioTool("select"); refreshSelectedPropsUI();
  }
  document.getElementById("finish-poly-btn")?.addEventListener("click", () => { if (state.studio.tempPoints.length >= 3) finalizeFigure([...state.studio.tempPoints]); });
  document.getElementById("clear-figure-btn")?.addEventListener("click", () => { state.studio.figurePoints = null; state.studio.tempPoints = []; state.studio.layers.forEach((l) => (l.clipToFigure = false)); document.getElementById("figure-dims-box").hidden = true; refreshSelectedPropsUI(); });
  function toLayerLocal(l, pt) { const dx = pt.x - l.cx, dy = pt.y - l.cy, c = Math.cos(-l.rotation), s = Math.sin(-l.rotation); return { x: dx * c - dy * s, y: dx * s + dy * c }; }
  function getSelectedLayer() { return state.studio.layers.find((l) => l.id === state.studio.selectedId) || null; }
  function getHandleHit(l, pt) {
    const loc = toLayerLocal(l, pt), hw = l.w / 2, hh = l.h / 2;
    if (Math.hypot(loc.x, loc.y - (-hh - 26)) <= 12) return { action: "rotate" };
    for (const c of [{ name: "nw", x: -hw, y: -hh }, { name: "ne", x: hw, y: -hh }, { name: "se", x: hw, y: hh }, { name: "sw", x: -hw, y: hh }]) if (Math.hypot(loc.x - c.x, loc.y - c.y) <= 12) return { action: "resize", corner: c.name };
    return null;
  }
  function hitTestLayers(pt) { for (let i = state.studio.layers.length - 1; i >= 0; i--) { const l = state.studio.layers[i]; if (l.type === "stroke") continue; const loc = toLayerLocal(l, pt); if (Math.abs(loc.x) <= l.w / 2 + 6 && Math.abs(loc.y) <= l.h / 2 + 6) return l; } return null; }

  studioCanvas?.addEventListener("pointerdown", (e) => {
    if (!state.studio.image) return; const pt = getCanvasCoords(studioCanvas, e), tool = state.studio.tool;
    if (tool === "fig-polygon") { state.studio.tempPoints.push(pt); return; }
    if (tool === "fig-rect") { state.studio.isDrawing = true; state.studio.rectStart = pt; state.studio.liveRect = null; return; }
    if (tool === "fig-freehand") { state.studio.isDrawing = true; state.studio.tempPoints = [pt]; return; }
    if (tool === "paint") { state.studio.isDrawing = true; state.studio.layers.push({ id: uid(), type: "stroke", name: "Brush Doodle", color: document.getElementById("paint-color").value, lineWidth: parseInt(paintSizeInput.value, 10) || 8, points: [pt], opacity: 1, blendMode: "source-over" }); state.studio.selectedId = null; refreshLayersUI(); refreshSelectedPropsUI(); return; }
    const sel = getSelectedLayer(); if (sel) { const h = getHandleHit(sel, pt); if (h) { state.studio.dragAction = h.action; state.studio.dragStartPt = pt; state.studio.origLayer = { ...sel }; return; } }
    const hit = hitTestLayers(pt);
    if (hit) { state.studio.selectedId = hit.id; state.studio.dragAction = "move"; state.studio.dragStartPt = pt; state.studio.origLayer = { ...hit }; }
    else state.studio.selectedId = null;
    refreshLayersUI(); refreshSelectedPropsUI();
  });
  studioCanvas?.addEventListener("pointermove", (e) => {
    const pt = getCanvasCoords(studioCanvas, e), tool = state.studio.tool;
    if (state.studio.isDrawing) {
      if (tool === "fig-rect") state.studio.liveRect = normalizeBox(state.studio.rectStart, pt);
      else if (tool === "fig-freehand") { const l = state.studio.tempPoints[state.studio.tempPoints.length - 1]; if (Math.hypot(pt.x - l.x, pt.y - l.y) > 4) state.studio.tempPoints.push(pt); }
      else if (tool === "paint") { const top = state.studio.layers[state.studio.layers.length - 1]; if (top && top.type === "stroke") { const l = top.points[top.points.length - 1]; if (Math.hypot(pt.x - l.x, pt.y - l.y) > 2) top.points.push(pt); } }
      return;
    }
    const sel = getSelectedLayer(); if (!sel || !state.studio.dragAction) return; const o = state.studio.origLayer;
    if (state.studio.dragAction === "move") { sel.cx = o.cx + (pt.x - state.studio.dragStartPt.x); sel.cy = o.cy + (pt.y - state.studio.dragStartPt.y); sel.clipToFigure = false; }
    else if (state.studio.dragAction === "rotate") sel.rotation = Math.atan2(pt.y - sel.cy, pt.x - sel.cx) + Math.PI / 2;
    else if (state.studio.dragAction === "resize") { const f = Math.max(14, Math.hypot(pt.x - o.cx, pt.y - o.cy)) / Math.max(10, Math.hypot(state.studio.dragStartPt.x - o.cx, state.studio.dragStartPt.y - o.cy)); sel.w = Math.max(24, o.w * f); sel.h = Math.max(24, o.h * f); sel.clipToFigure = false; updatePropSizeChip(sel); }
  });
  studioCanvas?.addEventListener("pointerup", () => {
    if (state.studio.isDrawing) {
      state.studio.isDrawing = false;
      if (state.studio.tool === "fig-rect" && state.studio.liveRect) { const r = state.studio.liveRect; if (r.w > 12 && r.h > 12) finalizeFigure([{ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y }, { x: r.x + r.w, y: r.y + r.h }, { x: r.x, y: r.y + r.h }]); state.studio.liveRect = null; }
      else if (state.studio.tool === "fig-freehand") { if (state.studio.tempPoints.length >= 5) finalizeFigure([...state.studio.tempPoints]); else state.studio.tempPoints = []; }
    }
    state.studio.dragAction = null; state.studio.origLayer = null; refreshLayersUI(); refreshSelectedPropsUI();
  });
  studioCanvas?.addEventListener("dblclick", () => { if (state.studio.tool === "fig-polygon" && state.studio.tempPoints.length >= 3) finalizeFigure([...state.studio.tempPoints]); });

  function syncStudioHeader() { const b = document.getElementById("studio-dims-banner"); if (b && state.meas.objDims) { const d = state.meas.objDims; b.innerHTML = `<span>${escHtml(d.name)}:</span> <strong>${d.widthCm > 0.5 && d.heightCm > 0.5 ? `${d.widthCm.toFixed(1)} × ${d.heightCm.toFixed(1)} cm` : `${d.majorCm.toFixed(1)} cm`}</strong>`; } }
  function updatePropSizeChip(l) { const el = document.getElementById("prop-real-size"); if (el) el.textContent = (!l || !state.studio.cmPerPx) ? "-- cm" : `${(l.w * state.studio.cmPerPx).toFixed(1)} × ${(l.h * state.studio.cmPerPx).toFixed(1)} cm`; }
  function refreshSelectedPropsUI() {
    const sel = getSelectedLayer(), pb = document.getElementById("selected-props"), hi = document.getElementById("no-selection-hint");
    if (!pb || !hi) return;
    if (!sel || sel.type === "stroke") { pb.hidden = true; hi.hidden = false; return; }
    pb.hidden = false; hi.hidden = true; updatePropSizeChip(sel);
    document.getElementById("prop-blend").value = sel.blendMode || "source-over";
    document.getElementById("prop-opacity").value = Math.round((sel.opacity ?? 1) * 100);
    document.getElementById("prop-sticker-edge").classList.toggle("active", !!sel.stickerBorder);
    document.getElementById("prop-fit-figure-btn").hidden = !(state.studio.figurePoints && state.studio.figurePoints.length >= 3);
  }
  function refreshLayersUI() {
    const list = document.getElementById("layers-list"); if (!list) return; list.innerHTML = "";
    if (!state.studio.layers.length) { list.innerHTML = `<div class="muted small">No elements added yet.</div>`; return; }
    for (let i = state.studio.layers.length - 1; i >= 0; i--) {
      const l = state.studio.layers[i], row = document.createElement("div"); row.className = "layer-row" + (l.id === state.studio.selectedId ? " selected" : "");
      const meta = document.createElement("div"); meta.className = "layer-meta"; meta.innerHTML = `<strong>${escHtml(l.name)}</strong><span class="muted small">${l.type === "stroke" ? "Brush Doodle" : state.studio.cmPerPx ? `${(l.w * state.studio.cmPerPx).toFixed(1)} × ${(l.h * state.studio.cmPerPx).toFixed(1)} cm` : ""}</span>`;
      const del = document.createElement("button"); del.className = "btn btn-mini btn-danger-mini"; del.textContent = "Remove";
      del.addEventListener("click", (ev) => { ev.stopPropagation(); state.studio.layers = state.studio.layers.filter((x) => x.id !== l.id); if (state.studio.selectedId === l.id) state.studio.selectedId = null; refreshLayersUI(); refreshSelectedPropsUI(); });
      row.append(meta, del); row.addEventListener("click", () => { if (l.type !== "stroke") { state.studio.selectedId = l.id; setStudioTool("select"); } refreshLayersUI(); refreshSelectedPropsUI(); });
      list.appendChild(row);
    }
  }

  document.getElementById("prop-blend")?.addEventListener("change", (e) => { const s = getSelectedLayer(); if (s) s.blendMode = e.target.value; });
  document.getElementById("prop-opacity")?.addEventListener("input", (e) => { const s = getSelectedLayer(); if (s) s.opacity = parseInt(e.target.value, 10) / 100; });
  document.getElementById("prop-sticker-edge")?.addEventListener("click", () => { const s = getSelectedLayer(); if (s) { s.stickerBorder = !s.stickerBorder; refreshSelectedPropsUI(); } });
  document.getElementById("prop-fit-figure-btn")?.addEventListener("click", () => { const s = getSelectedLayer(); if (s) { fitLayerInFigure(s); refreshLayersUI(); refreshSelectedPropsUI(); } });
  document.getElementById("prop-dup-btn")?.addEventListener("click", () => { const s = getSelectedLayer(); if (!s) return; const c = { ...s, id: uid(), cx: s.cx + 22, cy: s.cy + 22, clipToFigure: false, popStart: performance.now() }; state.studio.layers.push(c); state.studio.selectedId = c.id; refreshLayersUI(); refreshSelectedPropsUI(); });
  document.getElementById("prop-up-btn")?.addEventListener("click", () => { const i = state.studio.layers.findIndex((l) => l.id === state.studio.selectedId); if (i >= 0 && i < state.studio.layers.length - 1) { [state.studio.layers[i], state.studio.layers[i + 1]] = [state.studio.layers[i + 1], state.studio.layers[i]]; refreshLayersUI(); } });
  document.getElementById("prop-down-btn")?.addEventListener("click", () => { const i = state.studio.layers.findIndex((l) => l.id === state.studio.selectedId); if (i > 0) { [state.studio.layers[i], state.studio.layers[i - 1]] = [state.studio.layers[i - 1], state.studio.layers[i]]; refreshLayersUI(); } });
  document.getElementById("prop-del-btn")?.addEventListener("click", () => { state.studio.layers = state.studio.layers.filter((l) => l.id !== state.studio.selectedId); state.studio.selectedId = null; refreshLayersUI(); refreshSelectedPropsUI(); });

  /* EXPORT PNG */
  const exportModal = document.getElementById("export-modal");
  const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  async function addPngPhysicalSize(blob, ppm) {
    const buf = new Uint8Array(await blob.arrayBuffer()); let pos = 8;
    while (pos + 8 < buf.length) {
      const len = new DataView(buf.buffer, buf.byteOffset + pos).getUint32(0), tag = String.fromCharCode(buf[pos + 4], buf[pos + 5], buf[pos + 6], buf[pos + 7]);
      if (tag === "pHYs") { const dv = new DataView(buf.buffer, buf.byteOffset + pos); dv.setUint32(8, ppm); dv.setUint32(12, ppm); buf[pos + 16] = 1; dv.setUint32(17, crc32(buf.subarray(pos + 4, pos + 17))); return new Blob([buf], { type: "image/png" }); }
      pos += 12 + len;
    }
    const phys = new Uint8Array(21), dv = new DataView(phys.buffer); dv.setUint32(0, 9); phys[4] = 112; phys[5] = 72; phys[6] = 89; phys[7] = 115; dv.setUint32(8, ppm); dv.setUint32(12, ppm); phys[16] = 1; dv.setUint32(17, crc32(phys.subarray(4, 17)));
    const out = new Uint8Array(buf.length + phys.length); out.set(buf.subarray(0, 33), 0); out.set(phys, 33); out.set(buf.subarray(33), 33 + phys.length); return new Blob([out], { type: "image/png" });
  }
  function getDesignContentBounds() {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const l of state.studio.layers) {
      if (l.type === "stroke") { for (const p of l.points) { const pad = (l.lineWidth || 8) / 2; minX = Math.min(minX, p.x - pad); minY = Math.min(minY, p.y - pad); maxX = Math.max(maxX, p.x + pad); maxY = Math.max(maxY, p.y + pad); } }
      else { const c = Math.abs(Math.cos(l.rotation || 0)), s = Math.abs(Math.sin(l.rotation || 0)), hw = (l.w * c + l.h * s) / 2, hh = (l.w * s + l.h * c) / 2; minX = Math.min(minX, l.cx - hw); minY = Math.min(minY, l.cy - hh); maxX = Math.max(maxX, l.cx + hw); maxY = Math.max(maxY, l.cy + hh); }
    }
    if (state.studio.figurePoints && state.studio.figurePoints.length >= 3) { const f = getPolygonBounds(state.studio.figurePoints); minX = Math.min(minX, f.minX); minY = Math.min(minY, f.minY); maxX = Math.max(maxX, f.maxX); maxY = Math.max(maxY, f.maxY); }
    if (!Number.isFinite(minX)) { const o = getOrientedBox(state.meas.objLines); return o ? { minX: o.cx - o.widthPx / 2, minY: o.cy - o.heightPx / 2, maxX: o.cx + o.widthPx / 2, maxY: o.cy + o.heightPx / 2 } : { minX: 0, minY: 0, maxX: studioCanvas.width, maxY: studioCanvas.height }; }
    return { minX, minY, maxX, maxY };
  }
  document.getElementById("export-png-btn")?.addEventListener("click", () => {
    if (!state.studio.image) return; const cm = state.studio.cmPerPx || 0.05, b = getDesignContentBounds();
    document.getElementById("export-grid-desc").textContent = `Exports artwork at true measured size (~${Math.ceil((b.maxX - b.minX) * cm + 3)} × ${Math.ceil((b.maxY - b.minY) * cm + 3)} cm) on 1 cm grid.`;
    exportModal.hidden = false;
  });
  document.getElementById("close-export-modal")?.addEventListener("click", () => { exportModal.hidden = true; });
  exportModal?.addEventListener("click", (e) => { if (e.target === exportModal) exportModal.hidden = true; });
  function downloadBlob(b, name) { const u = URL.createObjectURL(b), l = document.createElement("a"); l.download = name; l.href = u; l.click(); setTimeout(() => URL.revokeObjectURL(u), 1500); }
  document.getElementById("export-with-bg-btn")?.addEventListener("click", () => {
    exportModal.hidden = true; const off = document.createElement("canvas"); off.width = studioCanvas.width; off.height = studioCanvas.height;
    renderStudioScene(off.getContext("2d"), performance.now(), false, true);
    off.toBlob((b) => downloadBlob(b, `stickore-${(state.meas.objDims?.name || "object").toLowerCase().replace(/\s+/g, "-")}-mockup.png`), "image/png");
  });
  document.getElementById("export-grid-btn")?.addEventListener("click", async () => {
    exportModal.hidden = true; const cm = state.studio.cmPerPx || 0.05, b = getDesignContentBounds();
    const rw = Math.ceil(Math.max(2, (b.maxX - b.minX) * cm) + 3), rh = Math.ceil(Math.max(2, (b.maxY - b.minY) * cm) + 3);
    let pxCm = 96 / 2.54; if (rw * pxCm > 3600 || rh * pxCm > 3600) pxCm = Math.min(3600 / rw, 3600 / rh);
    const ow = Math.round(rw * pxCm), oh = Math.round(rh * pxCm), off = document.createElement("canvas"); off.width = ow; off.height = oh; const ctx = off.getContext("2d");
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, ow, oh); ctx.strokeStyle = "#e2e8f0"; ctx.lineWidth = 1;
    for (let i = 0; i <= rw; i++) { const x = Math.round(i * pxCm) + 0.5; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, oh); ctx.stroke(); }
    for (let i = 0; i <= rh; i++) { const y = Math.round(i * pxCm) + 0.5; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(ow, y); ctx.stroke(); }
    ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1.4; ctx.fillStyle = "#475569"; ctx.font = "bold 11px system-ui";
    for (let i = 0; i <= rw; i += 5) { const x = Math.round(i * pxCm) + 0.5; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, oh); ctx.stroke(); if (i > 0 && i < rw) ctx.fillText(`${i}cm`, x + 4, 14); }
    for (let i = 0; i <= rh; i += 5) { const y = Math.round(i * pxCm) + 0.5; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(ow, y); ctx.stroke(); if (i > 0 && i < rh) ctx.fillText(`${i}cm`, 5, y - 4); }
    const sf = pxCm * cm, ccx = (b.minX + b.maxX) / 2, ccy = (b.minY + b.maxY) / 2, ts = performance.now() / 1000;
    ctx.save(); ctx.translate(ow / 2, oh / 2); ctx.scale(sf, sf); ctx.translate(-ccx, -ccy);
    if (document.getElementById("export-include-fig").checked && state.studio.figurePoints && state.studio.figurePoints.length >= 3) {
      const pts = state.studio.figurePoints; ctx.save(); ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.closePath();
      ctx.strokeStyle = "#6366f1"; ctx.lineWidth = 2 / sf; ctx.setLineDash([6 / sf, 4 / sf]); ctx.stroke(); ctx.restore();
    }
    for (const l of state.studio.layers) {
      ctx.save(); ctx.globalAlpha = l.opacity ?? 1; ctx.globalCompositeOperation = l.blendMode === "multiply" ? "multiply" : "source-over";
      if (l.type === "stroke") { if (l.points.length >= 2) { ctx.strokeStyle = l.color; ctx.lineWidth = l.lineWidth; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(l.points[0].x, l.points[0].y); for (let i = 1; i < l.points.length; i++) ctx.lineTo(l.points[i].x, l.points[i].y); ctx.stroke(); } ctx.restore(); continue; }
      if (l.clipToFigure && state.studio.figurePoints && state.studio.figurePoints.length >= 3) { const pts = state.studio.figurePoints; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.closePath(); ctx.clip(); }
      ctx.translate(l.cx, l.cy); ctx.rotate(l.rotation || 0);
      if (l.stickerBorder) { ctx.shadowColor = "rgba(15,23,42,0.25)"; ctx.shadowBlur = 8; }
      if (l.type === "sticker") { const s = Math.min(l.w, l.h) / 200; ctx.scale(s, s); drawStickerArtwork(ctx, l.stickerId, ts); }
      else if (l.type === "image" && l.img) ctx.drawImage(l.img, -l.w / 2, -l.h / 2, l.w, l.h);
      else if (l.type === "text") { ctx.font = `800 48px ${l.fontFamily}`; ctx.scale((l.w - 16) / Math.max(40, ctx.measureText(l.text).width), (l.h - 12) / 48); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineWidth = 6; ctx.strokeStyle = l.strokeColor; ctx.strokeText(l.text, 0, 2); ctx.fillStyle = l.color; ctx.fillText(l.text, 0, 2); }
      ctx.restore();
    }
    ctx.restore();
    const bt = `1 sq = 1 cm | Sheet: ${rw} × ${rh} cm (Actual Size)`; ctx.font = "bold 12px system-ui"; const bw = ctx.measureText(bt).width + 18;
    ctx.fillStyle = "rgba(15,23,42,0.88)"; ctx.fillRect(Math.max(0, ow - bw - 10), Math.max(0, oh - 30), bw, 22); ctx.fillStyle = "#f8fafc"; ctx.fillText(bt, Math.max(6, ow - bw - 1), Math.max(16, oh - 15));
    off.toBlob(async (raw) => downloadBlob(await addPngPhysicalSize(raw, Math.round(pxCm * 100)), `stickore-real-size-${rw}x${rh}cm.png`), "image/png");
  });

  /* VECTOR ILLUSTRATIONS + STUDIO RENDER */
  function drawStickerArtwork(ctx, id, ts) {
    switch (id) {
      case "duck": drawAnimatedDuckLocal(ctx, ts); break;
      case "star": { const p = 1 + Math.sin(ts * 4) * 0.06; ctx.scale(p, p); ctx.rotate(Math.sin(ts * 1.8) * 0.12); ctx.fillStyle = "#fde047"; ctx.strokeStyle = "#d97706"; ctx.lineWidth = 4; ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 === 0 ? 78 : 34, a = (i * Math.PI) / 5 - Math.PI / 2; if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#0f172a"; ctx.beginPath(); ctx.arc(-14, -4, 5, 0, Math.PI * 2); ctx.arc(14, -4, 5, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(0, 6, 10, 0.15, Math.PI - 0.15); ctx.stroke(); break; }
      case "rocket": { ctx.translate(0, Math.sin(ts * 6) * 4); const fl = 18 + Math.sin(ts * 24) * 8; ctx.fillStyle = "#f97316"; ctx.beginPath(); ctx.moveTo(-16, 42); ctx.lineTo(0, 46 + fl); ctx.lineTo(16, 42); ctx.closePath(); ctx.fill(); ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.moveTo(-28, 15); ctx.lineTo(-52, 48); ctx.lineTo(-20, 42); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(28, 15); ctx.lineTo(52, 48); ctx.lineTo(20, 42); ctx.closePath(); ctx.fill(); ctx.fillStyle = "#f8fafc"; ctx.strokeStyle = "#334155"; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, -4, 30, 56, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.arc(0, -34, 24, Math.PI, 0); ctx.fill(); ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.arc(0, -10, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); break; }
      case "flower": { ctx.save(); ctx.rotate(ts * 0.8); ["#fb7185", "#f472b6", "#c084fc", "#f472b6", "#fb7185", "#c084fc"].forEach((col, i) => { ctx.save(); ctx.rotate((i * Math.PI) / 3); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, -45, 22, 32, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }); ctx.restore(); ctx.fillStyle = "#facc15"; ctx.strokeStyle = "#ca8a04"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); break; }
      case "heart": { const b = 1 + Math.max(0, Math.sin(ts * 5)) * 0.1; ctx.scale(b, b); ctx.fillStyle = "#f43f5e"; ctx.strokeStyle = "#9f1239"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 66); ctx.bezierCurveTo(-86, 12, -82, -62, -32, -62); ctx.bezierCurveTo(-8, -62, 0, -36, 0, -36); ctx.bezierCurveTo(0, -36, 8, -62, 32, -62); ctx.bezierCurveTo(82, -62, 86, 12, 0, 66); ctx.closePath(); ctx.fill(); ctx.stroke(); break; }
      case "crown": { ctx.rotate(Math.sin(ts * 3) * 0.06); ctx.fillStyle = "#facc15"; ctx.strokeStyle = "#b45309"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-68, 42); ctx.lineTo(-76, -34); ctx.lineTo(-34, 6); ctx.lineTo(0, -54); ctx.lineTo(34, 6); ctx.lineTo(76, -34); ctx.lineTo(68, 42); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.arc(0, 14, 9, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.arc(-38, 18, 7, 0, Math.PI * 2); ctx.arc(38, 18, 7, 0, Math.PI * 2); ctx.fill(); break; }
      case "bolt": { const g = 1 + Math.sin(ts * 7) * 0.06; ctx.scale(g, g); ctx.fillStyle = "#facc15"; ctx.strokeStyle = "#ea580c"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(14, -80); ctx.lineTo(-48, 8); ctx.lineTo(-4, 8); ctx.lineTo(-18, 80); ctx.lineTo(50, -10); ctx.lineTo(6, -10); ctx.closePath(); ctx.fill(); ctx.stroke(); break; }
    }
  }
  function drawAnimatedDuckLocal(ctx, ts) {
    const bob = Math.sin(ts * 5.2) * 4, wa = Math.sin(ts * 8.5) * 0.28, fs = Math.sin(ts * 5.2) * 4;
    ctx.strokeStyle = "#ea580c"; ctx.fillStyle = "#f97316"; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-18, 52 + bob * 0.4); ctx.lineTo(-18 + fs, 74); ctx.stroke(); ctx.beginPath(); ctx.ellipse(-10 + fs, 76, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(14, 52 + bob * 0.4); ctx.lineTo(14 - fs, 74); ctx.stroke(); ctx.beginPath(); ctx.ellipse(22 - fs, 76, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#facc15"; ctx.strokeStyle = "#ca8a04"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-50, 12 + bob); ctx.quadraticCurveTo(-88, -12 + bob, -76, 18 + bob); ctx.quadraticCurveTo(-86, 30 + bob, -46, 32 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.ellipse(-6, 22 + bob, 52, 36, -0.06, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(30, -32 + bob, 27, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(22, -57 + bob); ctx.quadraticCurveTo(28, -76 + bob, 36, -57 + bob); ctx.fill(); ctx.stroke();
    const q = Math.max(0, Math.sin(ts * 3.5)) * 4; ctx.fillStyle = "#f97316"; ctx.strokeStyle = "#c2410c";
    ctx.beginPath(); ctx.ellipse(66, -30 + bob - q * 0.4, 18, 6, 0.05, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(64, -22 + bob + q * 0.6, 15, 5, -0.05, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.translate(39, -38 + bob); if (ts % 3.2 > 3.04) ctx.scale(1, 0.15); ctx.fillStyle = "#0f172a"; ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(1.8, -1.8, 2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.fillStyle = "rgba(244,63,94,0.38)"; ctx.beginPath(); ctx.ellipse(24, -22 + bob, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(-8, 16 + bob); ctx.rotate(wa); ctx.fillStyle = "#facc15"; ctx.strokeStyle = "#ca8a04"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(-10, 8, 26, 14, -0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
  }

  function renderStudioScene(ctx, nowMs, showOverlays = true, includeBg = true) {
    if (!ctx) return; const ts = nowMs / 1000; ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    if (includeBg && state.studio.image) ctx.drawImage(state.studio.image, 0, 0, ctx.canvas.width, ctx.canvas.height);
    if (showOverlays) {
      const obb = getOrientedBox(state.meas.objLines);
      if (obb && obb.corners) { ctx.save(); ctx.strokeStyle = "rgba(255,214,10,0.4)"; ctx.setLineDash([6, 6]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(obb.corners[0].x, obb.corners[0].y); for (let i = 1; i < 4; i++) ctx.lineTo(obb.corners[i].x, obb.corners[i].y); ctx.closePath(); ctx.stroke(); ctx.restore(); }
      if (state.studio.figurePoints && state.studio.figurePoints.length >= 3) { const pts = state.studio.figurePoints; ctx.save(); ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.closePath(); ctx.fillStyle = "rgba(10,132,255,0.14)"; ctx.fill(); ctx.strokeStyle = "#0a84ff"; ctx.lineWidth = 2.5; ctx.setLineDash([6, 4]); ctx.stroke(); ctx.restore(); }
    }
    for (const l of state.studio.layers) {
      ctx.save(); ctx.globalAlpha = l.opacity ?? 1; ctx.globalCompositeOperation = l.blendMode || "source-over";
      if (l.type === "stroke") { if (l.points.length >= 2) { ctx.strokeStyle = l.color; ctx.lineWidth = l.lineWidth; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(l.points[0].x, l.points[0].y); for (let i = 1; i < l.points.length; i++) ctx.lineTo(l.points[i].x, l.points[i].y); ctx.stroke(); } ctx.restore(); continue; }
      if (l.clipToFigure && state.studio.figurePoints && state.studio.figurePoints.length >= 3) { const pts = state.studio.figurePoints; ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.closePath(); ctx.clip(); }
      const el = Math.min(1, (nowMs - (l.popStart || 0)) / 240), ps = el < 1 ? 0.55 + 0.45 * Math.sin((el * Math.PI) / 2) : 1;
      ctx.translate(l.cx, l.cy); ctx.rotate(l.rotation || 0); ctx.scale(ps, ps);
      if (l.stickerBorder) { ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 10; }
      if (l.type === "sticker") { const s = Math.min(l.w, l.h) / 200; ctx.scale(s, s); drawStickerArtwork(ctx, l.stickerId, ts); }
      else if (l.type === "image" && l.img) ctx.drawImage(l.img, -l.w / 2, -l.h / 2, l.w, l.h);
      else if (l.type === "text") { ctx.font = `800 48px ${l.fontFamily}`; ctx.scale((l.w - 16) / Math.max(40, ctx.measureText(l.text).width), (l.h - 12) / 48); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineWidth = 6; ctx.strokeStyle = l.strokeColor; ctx.strokeText(l.text, 0, 2); ctx.fillStyle = l.color; ctx.fillText(l.text, 0, 2); }
      ctx.restore();
    }
    if (!showOverlays) return;
    if (state.studio.tempPoints.length > 0) {
      const pts = state.studio.tempPoints; ctx.save(); ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y); ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 3; ctx.stroke();
      if (state.studio.tool === "fig-polygon") pts.forEach((p) => { ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill(); });
      ctx.restore();
    }
    if (state.studio.liveRect) drawLabeledBox(ctx, state.studio.liveRect, "#0a84ff", "Figure Zone");
    const sel = getSelectedLayer();
    if (sel && sel.type !== "stroke") {
      ctx.save(); ctx.translate(sel.cx, sel.cy); ctx.rotate(sel.rotation || 0);
      const hw = sel.w / 2, hh = sel.h / 2; ctx.strokeStyle = "#0a84ff"; ctx.lineWidth = 2; ctx.strokeRect(-hw, -hh, sel.w, sel.h);
      ctx.beginPath(); ctx.moveTo(0, -hh); ctx.lineTo(0, -hh - 26); ctx.stroke();
      ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#0a84ff"; ctx.beginPath(); ctx.arc(0, -hh - 26, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].forEach(([cx, cy]) => { ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#0a84ff"; ctx.fillRect(cx - 5, cy - 5, 10, 10); ctx.strokeRect(cx - 5, cy - 5, 10, 10); });
      ctx.restore();
    }
  }

  function animationLoop(nowMs) {
    const ts = nowMs / 1000;
    for (const it of previewCanvases) { it.ctx.clearRect(0, 0, 72, 72); it.ctx.save(); it.ctx.translate(36, 38); it.ctx.scale(0.35, 0.35); drawStickerArtwork(it.ctx, it.id, ts); it.ctx.restore(); }
    if (state.currentView === "studio" && studioCtx) renderStudioScene(studioCtx, nowMs, true, true);
    requestAnimationFrame(animationLoop);
  }

  /* DEPTH SENSOR */
  const depthState = { hasWebXRLidar: false, scanning: false };
  function updateDepthModePills(t, l) { document.querySelectorAll("[data-depth-mode-pill]").forEach((e) => { e.textContent = t; e.classList.toggle("lidar", l); }); }
  function updateDepthReadouts(h) { document.querySelectorAll("[data-depth-readout]").forEach((e) => { e.innerHTML = h; }); }
  function setSonarBarsState(idx = -1, vis = false) { document.querySelectorAll(".sonar-bars").forEach((w) => { w.hidden = !vis; w.querySelectorAll("span").forEach((b, i) => b.classList.toggle("chirping", i === idx)); }); }
  async function detectLidarSupport() {
    if ("xr" in navigator && typeof navigator.xr.isSessionSupported === "function") {
      try { if (await navigator.xr.isSessionSupported("immersive-ar")) { depthState.hasWebXRLidar = true; updateDepthModePills("LiDAR Ready", true); return; } } catch {}
    }
    depthState.hasWebXRLidar = false; updateDepthModePills("5-Chirp Sonar", false);
  }
  async function tryLidarDepthScan() {
    const gl = document.getElementById("xr-depth-canvas").getContext("webgl", { xrCompatible: true }); if (!gl) throw new Error("No WebGL");
    const session = await navigator.xr.requestSession("immersive-ar", { requiredFeatures: ["local"], optionalFeatures: ["depth-sensing"], depthSensing: { usagePreference: ["cpu-optimized", "gpu-optimized"], dataFormatPreference: ["luminance-alpha", "float32"] } });
    if (!session.depthUsage) { await session.end(); throw new Error("No depth"); }
    await gl.makeXRCompatible(); await session.updateRenderState({ baseLayer: new XRWebGLLayer(session, gl) });
    const ref = await session.requestReferenceSpace("local");
    return new Promise((res, rej) => {
      let f = 0;
      const onF = async (t, frame) => {
        f++; const pose = frame.getViewerPose(ref);
        if (pose && pose.views.length > 0 && typeof frame.getDepthInformation === "function") {
          const info = frame.getDepthInformation(pose.views[0]), m = info ? info.getDepthInMeters(0.5, 0.5) : 0;
          if (m > 0.02 && m < 20) { await session.end(); res(m * 100); return; }
        }
        if (f > 45) { await session.end(); rej(new Error("Timeout")); return; }
        session.requestAnimationFrame(onF);
      };
      session.requestAnimationFrame(onF);
    });
  }
  async function runAcousticChirpScan() {
    const N = 5, DUR = 0.048, GAP = 0.28, F0 = 180, F1 = 420, ctx = new (window.AudioContext || window.webkitAudioContext)();
    await ctx.resume(); const sr = ctx.sampleRate, cl = Math.floor(DUR * sr), cd = new Float32Array(cl);
    for (let i = 0; i < cl; i++) { const t = i / sr; cd[i] = Math.sin(2 * Math.PI * (F0 * t + ((F1 - F0) / (2 * DUR)) * t * t)) * (0.5 * (1 - Math.cos((2 * Math.PI * i) / (cl - 1)))) * 0.65; }
    const buf = ctx.createBuffer(1, cl, sr); buf.copyToChannel(cd, 0);
    let mic = null, rec = null; const chunks = [];
    try {
      mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      rec = ctx.createScriptProcessor(2048, 1, 1); const sg = ctx.createGain(); sg.gain.value = 0;
      rec.onaudioprocess = (e) => chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
      ctx.createMediaStreamSource(mic).connect(rec); rec.connect(sg); sg.connect(ctx.destination);
    } catch { mic = null; }
    setSonarBarsState(-1, true); const t0 = ctx.currentTime + 0.08;
    for (let k = 0; k < N; k++) {
      const s = ctx.createBufferSource(); s.buffer = buf; s.connect(ctx.destination); s.start(t0 + k * GAP);
      setTimeout(() => { setSonarBarsState(k, true); updateDepthReadouts(`Chirp <strong>${k + 1}/${N}</strong> (${F0}-${F1} Hz)...`); }, Math.round((0.08 + k * GAP) * 1000));
    }
    await new Promise((r) => setTimeout(r, Math.round((0.08 + N * GAP + 0.22) * 1000)));
    if (rec) rec.disconnect(); if (mic) mic.getTracks().forEach((t) => t.stop()); setSonarBarsState(-1, false);
    if (!mic || !chunks.length) { await ctx.close(); return "Played 5 chirps (allow mic for echo depth)."; }
    const pcm = new Float32Array(chunks.reduce((s, a) => s + a.length, 0)); let off = 0; chunks.forEach((a) => { pcm.set(a, off); off += a.length; });
    const ws = Math.floor(GAP * sr), minL = Math.floor(0.0012 * sr), maxL = Math.floor(0.014 * sr), dists = []; let ratioSum = 0;
    for (let k = 0; k < N; k++) {
      const w0 = Math.max(0, Math.floor((0.03 + k * GAP) * sr)), w1 = Math.min(pcm.length - cl - 1, w0 + ws); if (w1 <= w0) continue;
      let di = -1, dp = 0; for (let i = w0; i < w1; i += 2) { let s = 0; for (let j = 0; j < cl; j += 2) s += pcm[i + j] * cd[j]; if (Math.abs(s) > dp) { dp = Math.abs(s); di = i; } }
      if (di < 0 || dp < 1e-4) continue;
      let el = -1, ep = 0; for (let i = di + minL; i < Math.min(pcm.length - cl - 1, di + maxL); i += 2) { let s = 0; for (let j = 0; j < cl; j += 2) s += pcm[i + j] * cd[j]; if (Math.abs(s) > ep) { ep = Math.abs(s); el = i - di; } }
      const rat = ep / dp; ratioSum += rat; if (el > 0 && rat > 0.14) dists.push((((el / sr) * 343) / 2) * 100);
    }
    await ctx.close();
    if (dists.length > 0) { dists.sort((a, b) => a - b); const med = dists[Math.floor(dists.length / 2)]; return `Depth: <strong>~${med.toFixed(0)} cm</strong> (${med < 50 ? "Close" : med < 110 ? "Medium" : "Far"}).`; }
    return `5 chirps complete • Proximity: <strong>${ratioSum / N > 0.25 ? "Close (~30-60 cm)" : "Open / Far (>80 cm)"}</strong>.`;
  }
  document.querySelectorAll(".depth-scan-btn").forEach((btn) => btn.addEventListener("click", async () => {
    if (depthState.scanning) return; depthState.scanning = true; document.querySelectorAll(".depth-scan-btn").forEach((b) => (b.disabled = true));
    try {
      if (depthState.hasWebXRLidar) { updateDepthReadouts("Starting LiDAR..."); try { const cm = await tryLidarDepthScan(); updateDepthReadouts(`LiDAR Depth: <strong>${cm.toFixed(1)} cm</strong>`); return; } catch { updateDepthModePills("5-Chirp Sonar", false); } }
      updateDepthReadouts(await runAcousticChirpScan());
    } finally { depthState.scanning = false; document.querySelectorAll(".depth-scan-btn").forEach((b) => (b.disabled = false)); }
  }));

  function runSplashLoader() {
    const loader = document.getElementById("splash-loader"), fill = document.getElementById("splash-fill"), pct = document.getElementById("splash-pct");
    if (!loader) return; let progress = 0;
    const hideLoader = () => { loader.classList.add("fade-out"); setTimeout(() => { loader.hidden = true; }, 550); };
    const timer = setInterval(() => {
      progress = Math.min(100, progress + Math.floor(Math.random() * 14) + 10);
      if (fill) fill.style.width = progress + "%"; if (pct) pct.textContent = progress + "%";
      if (progress >= 100) { clearInterval(timer); setTimeout(hideLoader, 180); }
    }, 50);
    setTimeout(() => { clearInterval(timer); hideLoader(); }, 2500);
  }

  window.COIN_HTML = COIN_HTML;
  window.uiIcon = uiIcon;
  window.state = state;
  window.uid = uid;
  window.storeGet = storeGet;
  window.storeSet = storeSet;
  window.getUsers = getUsers;
  window.saveUsers = saveUsers;
  window.ensureUserFields = ensureUserFields;
  window.getPlatformData = getPlatformData;
  window.savePlatformData = savePlatformData;
  window.getCurrentUserRecord = getCurrentUserRecord;
  window.purchaseWithStickers = purchaseWithStickers;
  window.syncWalletUI = syncWalletUI;
  window.showView = showView;
  window.escHtml = escHtml;
  window.safeHttpUrl = safeHttpUrl;
  window.safeImgUrl = safeImgUrl;
  window.safeDownloadUrl = safeDownloadUrl;
  window.PLAN_TIERS = PLAN_TIERS;
  window.hasActiveMembership = hasActiveMembership;
  window.requireSellerMembership = requireSellerMembership;
  window.consumeDailyCredits = consumeDailyCredits;
  window.syncCreditsUI = syncCreditsUI;
  window.openPlansModal = openPlansModal;
  window.syncFromCloud = syncFromCloud;
  window.pushCommunityActionToCloud = pushCommunityActionToCloud;
  window.authHeaders = authHeaders;
  window.isLocalhost = isLocalhost;

  (async function init() {
    runSplashLoader();
    initGoogleSignIn();
    getPlatformData();
    updateSellFormPreview();
    const savedUser = storeGet(STORAGE_SESSION_KEY), savedToken = storeGet(STORAGE_SESSION_TOKEN_KEY), users = getUsers();
    if (savedUser && users[savedUser] && isClientTokenFresh(savedToken)) {
      state.sessionToken = savedToken;
      await loginSuccess(savedUser);
    } else {
      storeRemove(STORAGE_SESSION_KEY); storeRemove(STORAGE_SESSION_TOKEN_KEY); showView("login");
    }
    detectLidarSupport();
    requestAnimationFrame(animationLoop);
  })();
})();
