/* =========================================================
   hub.js — Newsstand (1-Like-Per-User), Seller Gate & Credits
   ========================================================= */

const STORAGE_HUB_KEY = "stickore_hub_v1";

function hubSvg(name) {
  if (typeof window.uiIcon === "function") return window.uiIcon(name);
  return `<svg class="ui-ico" aria-hidden="true"><use href="#ico-${name}"></use></svg>`;
}

window.STICKORE_PROFESSIONS = window.STICKORE_PROFESSIONS || [
  { id: "game",     name: "Game Devs & Interactive" },
  { id: "arch",     name: "Architects & Spatial" },
  { id: "ai",       name: "AI Bot & Agent Builders" },
  { id: "art",      name: "2D/3D, Stickers & Merch" },
  { id: "writers",  name: "Writers & Educators" },
  { id: "web",      name: "Web, App & Tool Makers" },
  { id: "audio",    name: "Audio, Music & Voice" },
  { id: "film",     name: "Filmmakers & Motion" },
  { id: "hardware", name: "Hardware, Robotics & Rescue" },
  { id: "brand",    name: "Brand, UI/UX & Growth" },
];

const hubState = { artFilter: "all", guildFilter: "all", marketSearch: "", activeBotId: null, botTrialsUsed: {}, chatHistories: {} };

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
function guildLabel(id) { return (window.STICKORE_PROFESSIONS.find((g) => g.id === id) || {}).name || "General Guild"; }
function isOwnerMarked(id) { const p = getPlatformData(); return Array.isArray(p.markedItemIds) && p.markedItemIds.includes(id); }
function sortByOwnerMark(arr) { return [...arr].sort((a, b) => (isOwnerMarked(b.id) ? 1 : 0) - (isOwnerMarked(a.id) ? 1 : 0)); }

function populateGuildDropdowns() {
  const opts = window.STICKORE_PROFESSIONS.map((g) => `<option value="${escapeHtml(g.id)}">${escapeHtml(g.name)}</option>`).join("");
  ["bot-guild", "art-guild", "sell-guild", "app-guild", "gs-prof"].forEach((elId) => {
    const sel = document.getElementById(elId); if (!sel) return;
    const prev = sel.value; sel.innerHTML = opts;
    if (prev) sel.value = prev;
    else if (elId === "bot-guild") sel.value = "ai";
    else if (elId === "art-guild") sel.value = "writers";
    else if (elId === "sell-guild") sel.value = "art";
    else if (elId === "app-guild") sel.value = "web";
  });
}

function getHubData() {
  try {
    const raw = JSON.parse(storeGet(STORAGE_HUB_KEY));
    if (raw && Array.isArray(raw.articles) && Array.isArray(raw.bots) && Array.isArray(raw.apps)) return raw;
  } catch {}
  const seeded = {
    creatorPlans: { maya: 25, rohan: 20, kuro: 35 },
    subscriptions: {},
    spotlights: [{ title: "HandScale 1cm Spatial Kit", seller: "maya", guild: "arch" }],
    articles: [
      {
        id: "art_1", journal: "Student Builders Daily", title: "How I Built My First Web App in Class 9",
        author: "rohan", guild: "web", topic: "Newspaper", access: "free", price: 0, previewPct: 1, guildOnly: false, likes: 14,
        body: "1. Start small with index.html, style.css, and app.js.\n2. Build one working tool first, then test with friends.\n3. Use virtual Crowns to practice pricing safely.",
      },
      {
        id: "art_2", journal: "The Creator Times", title: "Inside the 70/30 Digital Economy: Pricing Your Work",
        author: "maya", guild: "art", topic: "Journal", access: "sub-only", price: 12, previewPct: 0.35, guildOnly: false, likes: 19,
        body: "Most student creators undercharge on their first drop. Start with free starter pieces to build loyal subscribers.\n\nOnce readers trust your journal, bundle 3 to 5 pieces into Packs and keep limited items scarce. Every subscriber gets instant access to your full archive.",
      },
      {
        id: "art_3", journal: "Design Systems Weekly", title: "Clean Dark Glass CSS & Motion Playbook",
        author: "kuro", guild: "brand", topic: "Magazine", access: "paid", price: 15, previewPct: 0.3, guildOnly: false, likes: 24,
        body: "Great interfaces feel weightless and clear at the same time.\n\nCombine subtle backdrop blur with clean typography and crisp tabular numerals. Avoid visual clutter by letting spacing and contrast carry the hierarchy.",
      },
    ],
    bots: [
      { id: "bot_1", name: "HTML & CSS Tutor", emoji: "JS", role: "Coding Helper", guild: "web", creator: "rohan", access: "free", price: 0, greeting: "Ask me about html, css, js, flexbox, or debug!", rules: [{ key: "html", reply: "HTML is the skeleton!" }, { key: "css", reply: "Try display: grid; gap: 16px;" }, { key: "js", reply: "Use addEventListener('click', ...)." }] },
      { id: "bot_2", name: "Exam Quiz Master", emoji: "QZ", role: "Quiz Master", guild: "writers", creator: "maya", access: "paid", price: 15, greeting: "Type 'science', 'math', or 'space'!", rules: [{ key: "science", reply: "Powerhouse of cell? Mitochondria!" }, { key: "math", reply: "90 + 45 triangle 3rd angle? 45 degrees!" }, { key: "space", reply: "Most moons? Saturn!" }] },
    ],
    apps: [
      { id: "app_1", title: "Mini Clicker Rocket", creator: "rohan", guild: "game", tag: "Game", price: 0, desc: "A tiny HTML/JS clicker game.", url: "", htmlCode: `<body style="margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#08090d;color:#fff;font-family:sans-serif;"><h2>Rocket Clicker</h2><p id="c" style="font-size:28px;">Score: 0</p><button onclick="s++;c.innerText='Score: '+s" style="padding:12px 24px;font-size:17px;border:none;border-radius:12px;background:#0a84ff;color:#fff;cursor:pointer;">Launch +1</button><script>let s=0;<\/script></body>`, upvotes: 18, comments: [{ user: "maya", text: "Super clean starter project!" }] },
    ],
  };
  storeSet(STORAGE_HUB_KEY, JSON.stringify(seeded));
  return seeded;
}
function saveHubData(d) { storeSet(STORAGE_HUB_KEY, JSON.stringify(d)); }
window.getHubData = getHubData; window.saveHubData = saveHubData;

/* =========================================================
   ONE LIKE PER USER (Server-Enforced + Local Toggle Fallback)
   ========================================================= */
function getArticleLikeInfo(art) {
  const plat = getPlatformData();
  const u = getCurrentUserRecord();
  const srv = plat.articleLikeState && plat.articleLikeState[art.id];
  const localLiked = Boolean(u && Array.isArray(u.likedArticleIds) && u.likedArticleIds.includes(art.id));
  if (srv && typeof srv.count === "number") {
    return { count: Math.max(Number(art.likes) || 0, srv.count), likedByMe: Boolean(srv.likedByMe || localLiked) };
  }
  return { count: Number(art.likes) || 0, likedByMe: localLiked };
}

async function toggleArticleLikeOnce(artId) {
  if (!state.user) return;
  const users = getUsers(), u = ensureUserFields(users[state.user]);
  const hub = getHubData(), art = hub.articles.find((x) => x.id === artId);
  if (!art) return;

  // Try server-authoritative toggle first when deployed on Cloudflare
  if (typeof window.isLocalhost === "function" && !window.isLocalhost() && state.sessionToken && typeof window.authHeaders === "function") {
    try {
      const res = await fetch("/api/store?scope=community", {
        method: "POST",
        headers: window.authHeaders(false),
        body: JSON.stringify({ action: "toggleArticleLike", payload: { articleId: artId } }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        const plat = getPlatformData();
        if (!plat.articleLikeState) plat.articleLikeState = {};
        plat.articleLikeState[artId] = { count: data.count, likedByMe: data.likedByMe };
        savePlatformData(plat);
        if (data.likedByMe) {
          if (!u.likedArticleIds.includes(artId)) u.likedArticleIds.push(artId);
        } else {
          u.likedArticleIds = u.likedArticleIds.filter((id) => id !== artId);
        }
        saveUsers(users);
        renderArticlesFeed();
        return;
      }
    } catch {}
  }

  // Local toggle fallback (strictly max 1 like per user account)
  const idx = u.likedArticleIds.indexOf(artId);
  if (idx >= 0) {
    u.likedArticleIds.splice(idx, 1);
    art.likes = Math.max(0, (Number(art.likes) || 0) - 1);
  } else {
    u.likedArticleIds.push(artId);
    art.likes = (Number(art.likes) || 0) + 1;
  }
  saveUsers(users);
  saveHubData(hub);
  renderArticlesFeed();
}

function isSubscribedTo(author) {
  if (!state.user || !author) return false;
  if (state.user === author) return true;
  const h = getHubData();
  return Array.isArray(h.subscriptions[state.user]) && h.subscriptions[state.user].includes(author);
}

function isGuildMember(guildId) {
  if (!guildId || typeof window.getServersData !== "function") return true;
  const sd = window.getServersData();
  return sd.servers.some((s) => s.guild === guildId && (s.owner === state.user || s.members.includes(state.user)));
}

function resetMarketFilters() {
  hubState.guildFilter = "all"; hubState.marketSearch = "";
  refreshMarketAllParts();
}

function renderGuildFilterBar() {
  const bar = document.getElementById("guild-filter-bar"); if (!bar) return;
  bar.innerHTML = ""; populateGuildDropdowns();
  const allBtn = document.createElement("button");
  allBtn.className = "btn btn-mini" + (hubState.guildFilter === "all" ? " active" : "");
  allBtn.textContent = "All Guilds";
  allBtn.addEventListener("click", () => { hubState.guildFilter = "all"; refreshMarketAllParts(); });
  bar.appendChild(allBtn);

  window.STICKORE_PROFESSIONS.forEach((g) => {
    const b = document.createElement("button");
    b.className = "btn btn-mini" + (hubState.guildFilter === g.id ? " active" : "");
    b.textContent = g.name;
    b.addEventListener("click", () => { hubState.guildFilter = g.id; refreshMarketAllParts(); });
    bar.appendChild(b);
  });

  const spBar = document.getElementById("featured-spotlights-bar");
  if (spBar) {
    const h = getHubData();
    spBar.innerHTML = (h.spotlights || []).slice(0, 4).map((s) => `<span class="marked-badge">${escapeHtml(s.title)} (@${escapeHtml(s.seller)})</span>`).join("");
  }
}

function refreshMarketAllParts() {
  renderGuildFilterBar(); renderBotsGrid(); renderCreatorsSubGrid(); renderArticlesFeed(); renderShowcaseGrid(); renderGuildsMarketGrid();
  if (typeof window.setDesignGuildFilter === "function") window.setDesignGuildFilter(hubState.guildFilter, hubState.marketSearch);
}
window.setMarketSearch = function (q) { hubState.marketSearch = (q || "").trim().toLowerCase(); refreshMarketAllParts(); };

window.promoteIdeaToMarketplace = function ({ title, desc, guild, imgSrc }) {
  showView("sellers"); populateGuildDropdowns();
  const tp = imgSrc ? "designs" : "others";
  document.querySelectorAll("[data-market-part]").forEach((b) => b.classList.toggle("active", b.dataset.marketPart === tp));
  document.querySelectorAll(".market-part").forEach((s) => (s.hidden = s.id !== `part-${tp}`));
  if (imgSrc) { document.getElementById("sell-title").value = title || "Guild Idea"; if (guild && document.getElementById("sell-guild")) document.getElementById("sell-guild").value = guild; }
  else { document.getElementById("app-title").value = title || "Guild Prototype"; document.getElementById("app-desc").value = desc || ""; if (guild && document.getElementById("app-guild")) document.getElementById("app-guild").value = guild; }
  alert("Idea promoted to Marketplace draft!");
};

document.querySelectorAll("[data-market-part]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const part = btn.dataset.marketPart;
    document.querySelectorAll("[data-market-part]").forEach((b) => b.classList.remove("active")); btn.classList.add("active");
    document.querySelectorAll(".market-part").forEach((sec) => (sec.hidden = true));
    const target = document.getElementById(`part-${part}`); if (target) target.hidden = false;
  });
});

/* PART 2: NEWSSTAND & JOURNAL PAYWALL */
function syncMySubPlanUI() {
  const h = getHubData(), price = h.creatorPlans[state.user] || 25;
  document.getElementById("my-sub-price").value = price;
  let subCount = 0; Object.values(h.subscriptions).forEach((l) => { if (Array.isArray(l) && l.includes(state.user)) subCount++; });
  document.getElementById("my-sub-stats").textContent = `${subCount} Subscriber${subCount === 1 ? "" : "s"} • Journal Sub: ${price} Crowns`;
}
document.getElementById("save-sub-plan-btn")?.addEventListener("click", () => {
  if (typeof window.requireSellerMembership === "function" && !window.requireSellerMembership()) return;
  const price = Math.max(5, parseInt(document.getElementById("my-sub-price").value, 10) || 25);
  const h = getHubData(); h.creatorPlans[state.user] = price; saveHubData(h); syncMySubPlanUI(); renderCreatorsSubGrid();
});
document.getElementById("art-access")?.addEventListener("change", (e) => { document.getElementById("art-price-wrap").hidden = e.target.value !== "paid"; });

document.getElementById("article-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const access = document.getElementById("art-access").value;
  if (access !== "free" && typeof window.requireSellerMembership === "function" && !window.requireSellerMembership()) return;
  if (typeof window.consumeDailyCredits === "function" && !(await window.consumeDailyCredits(1, "Publish Article"))) return;
  const journal = document.getElementById("art-journal")?.value.trim() || "stickore Journal";
  const title = document.getElementById("art-title").value.trim(), topic = document.getElementById("art-topic").value, guild = document.getElementById("art-guild")?.value || "writers";
  const previewPct = parseFloat(document.getElementById("art-preview-pct")?.value || "0.3");
  const guildOnly = !!document.getElementById("art-guild-only")?.checked;
  const price = access === "paid" ? Math.max(1, parseInt(document.getElementById("art-price").value, 10) || 12) : 0;
  const body = document.getElementById("art-body").value.trim(); if (!title || !body) return;
  const h = getHubData(); if (!h.creatorPlans[state.user]) h.creatorPlans[state.user] = 25;
  h.articles.unshift({ id: uid("art_"), journal, title, author: state.user, guild, topic, access, price, previewPct, guildOnly, likes: 0, body });
  saveHubData(h); e.target.reset(); document.getElementById("art-price-wrap").hidden = true; populateGuildDropdowns();
  renderCreatorsSubGrid(); renderArticlesFeed();
});

document.querySelectorAll("[data-art-filter]").forEach((btn) => {
  btn.addEventListener("click", () => { hubState.artFilter = btn.dataset.artFilter; document.querySelectorAll("[data-art-filter]").forEach((b) => b.classList.remove("active")); btn.classList.add("active"); renderArticlesFeed(); });
});

function subscribeToCreator(author, subPrice) {
  if (isSubscribedTo(author)) return true;
  const taxPct = getPlatformData().taxPercent ?? 30, tax = Math.max(1, Math.round(subPrice * (taxPct / 100)));
  if (!confirm(`Subscribe to @${author}'s Journal for ${subPrice} Crowns?\n(Creator: ${subPrice - tax} • Tax: ${tax})\n\nAll digital subscriptions are final once delivered.`)) return false;
  if (!purchaseWithStickers({ price: subPrice, sellerUsername: author, itemId: `sub_${author}`, label: `Journal Sub @${author}`, cat: "press" })) return false;
  const h = getHubData(); if (!Array.isArray(h.subscriptions[state.user])) h.subscriptions[state.user] = [];
  if (!h.subscriptions[state.user].includes(author)) h.subscriptions[state.user].push(author);
  saveHubData(h); renderCreatorsSubGrid(); renderArticlesFeed(); renderBotsGrid(); return true;
}

function openNewsstandReader(art) {
  const h = getHubData(), u = getCurrentUserRecord(), owned = u ? u.ownedItems : [];
  const isAuthor = art.author === state.user, subPrice = h.creatorPlans[art.author] || 25;
  const guildBlocked = art.guildOnly && !isAuthor && !isGuildMember(art.guild);
  const paidUnlocked = isAuthor || art.access === "free" || isSubscribedTo(art.author) || (art.access === "paid" && owned.includes(art.id));
  const fullUnlocked = paidUnlocked && !guildBlocked;

  document.getElementById("reader-journal").textContent = `${art.journal || "stickore Journal"} • ${art.topic}`;
  document.getElementById("reader-title").textContent = art.title;
  document.getElementById("reader-meta").textContent = `By @${art.author} • ${guildLabel(art.guild)} • ${Math.max(1, Math.ceil(art.body.split(/\s+/).length / 180))} min read`;

  const bodyEl = document.getElementById("reader-body"), pwWrap = document.getElementById("reader-paywall-wrap");
  const blurTail = document.getElementById("reader-blurred-tail"), actions = document.getElementById("paywall-actions");

  if (fullUnlocked) {
    bodyEl.hidden = false; bodyEl.textContent = art.body; pwWrap.hidden = true;
  } else {
    const pct = typeof art.previewPct === "number" ? art.previewPct : 0.3;
    const cutIdx = pct <= 0 ? 0 : Math.max(40, Math.floor(art.body.length * pct));
    const freePart = art.body.slice(0, cutIdx);
    const lockedPart = art.body.slice(cutIdx) || "Subscribe to read the rest of this story and full journal archive.";
    bodyEl.hidden = !freePart; bodyEl.textContent = freePart ? freePart + "..." : "";
    pwWrap.hidden = false; blurTail.textContent = lockedPart + "\n\n" + lockedPart;
    actions.innerHTML = "";
    if (guildBlocked) {
      document.getElementById("paywall-heading").textContent = `Restricted to ${guildLabel(art.guild)} Members`;
      document.getElementById("paywall-desc").textContent = `Join ${guildLabel(art.guild)} to read this issue.`;
      const gBtn = document.createElement("button"); gBtn.className = "btn btn-primary btn-full"; gBtn.textContent = "View Guilds";
      gBtn.addEventListener("click", () => { document.getElementById("article-reader-modal").hidden = true; document.querySelector('[data-market-part="guilds"]')?.click(); });
      actions.appendChild(gBtn);
    } else {
      document.getElementById("paywall-heading").textContent = `Subscribe to ${art.journal || "this Journal"} to read more`;
      document.getElementById("paywall-desc").textContent = `You reached the preview limit. Subscribe to @${art.author} to unlock.`;
      const subBtn = document.createElement("button"); subBtn.className = "btn btn-primary";
      subBtn.innerHTML = `Subscribe (${COIN_HTML} ${Number(subPrice) || 25})`;
      subBtn.addEventListener("click", () => { if (subscribeToCreator(art.author, subPrice)) openNewsstandReader(art); });
      actions.appendChild(subBtn);
      if (art.access === "paid" && art.price > 0) {
        const buyBtn = document.createElement("button"); buyBtn.className = "btn btn-secondary";
        buyBtn.innerHTML = `Buy Article (${COIN_HTML} ${Number(art.price) || 0})`;
        buyBtn.addEventListener("click", () => {
          if (confirm(`Buy "${art.title}" for ${art.price} Crowns?\n\nAll digital purchases are final once delivered.`) && purchaseWithStickers({ price: art.price, sellerUsername: art.author, itemId: art.id, label: `Issue: ${art.title}`, cat: "press" })) {
            renderArticlesFeed(); openNewsstandReader(art);
          }
        });
        actions.appendChild(buyBtn);
      }
    }
  }
  document.getElementById("article-reader-modal").hidden = false;
}

function renderCreatorsSubGrid() {
  const grid = document.getElementById("creators-sub-grid"); if (!grid) return; grid.innerHTML = "";
  const h = getHubData();
  Object.keys(h.creatorPlans).forEach((author) => {
    const price = Number(h.creatorPlans[author]) || 25, subbed = isSubscribedTo(author);
    const card = document.createElement("div"); card.className = "pack-card";
    card.innerHTML = `<strong>@${escapeHtml(author)}'s Journal</strong><small class="muted">Full Archive &amp; Sub-Only Bots</small>`;
    const btn = document.createElement("button"); btn.className = "btn btn-full btn-secondary"; btn.disabled = subbed;
    btn.innerHTML = author === state.user ? "Your Journal" : subbed ? "Subscribed" : `Subscribe • ${COIN_HTML} ${price}`;
    btn.addEventListener("click", () => subscribeToCreator(author, price));
    card.appendChild(btn); grid.appendChild(card);
  });
}

function renderArticlesFeed() {
  const feed = document.getElementById("articles-feed"); if (!feed) return; feed.innerHTML = "";
  const h = getHubData(), u = getCurrentUserRecord(), owned = u ? u.ownedItems : [], q = hubState.marketSearch;
  const list = sortByOwnerMark(h.articles.filter((a) =>
    (hubState.artFilter === "all" || a.access === hubState.artFilter) &&
    (hubState.guildFilter === "all" || !a.guild || a.guild === hubState.guildFilter) &&
    (!q || a.title.toLowerCase().includes(q) || (a.journal || "").toLowerCase().includes(q) || a.author.toLowerCase().includes(q))
  ));
  if (!list.length) { feed.appendChild(window.buildConfusedEmptyState(q || guildLabel(hubState.guildFilter), resetMarketFilters)); return; }

  list.forEach((art) => {
    const marked = isOwnerMarked(art.id), isAuthor = art.author === state.user;
    const unlocked = isAuthor || art.access === "free" || (art.access === "paid" && owned.includes(art.id)) || isSubscribedTo(art.author);
    const badgeTxt = art.access === "free" ? "FREE" : art.access === "sub-only" ? "SUB-ONLY" : `${COIN_HTML} ${Number(art.price) || 0}`;
    const likeInfo = getArticleLikeInfo(art);
    const card = document.createElement("div"); card.className = "hub-card" + (marked ? " owner-marked-card" : "");
    card.innerHTML = `
      <div class="hub-card-top"><span class="tier-badge tier-Rare">${escapeHtml(art.journal || art.topic)}</span>${marked ? `<span class="marked-badge">Owner's Pick</span>` : ""}<span class="price-badge ${unlocked ? "owned" : ""}">${unlocked && art.access !== "free" ? "UNLOCKED" : badgeTxt}</span></div>
      <strong>${escapeHtml(art.title)}</strong>
      <small class="muted">By @${escapeHtml(art.author)} • ${escapeHtml(guildLabel(art.guild))}${art.guildOnly ? " • Guild" : ""} • ${likeInfo.count} Likes</small>
      <p class="muted small">${escapeHtml(art.body.slice(0, 85))}...</p>`;

    const row = document.createElement("div"); row.className = "btn-row";
    const readBtn = document.createElement("button"); readBtn.className = "btn btn-mini " + (unlocked ? "active" : "");
    readBtn.innerHTML = `${hubSvg("news")} ${unlocked ? "Read Article" : "Read Preview"}`;
    readBtn.addEventListener("click", () => openNewsstandReader(art));

    const likeBtn = document.createElement("button");
    likeBtn.className = "btn btn-mini liked-btn" + (likeInfo.likedByMe ? " liked" : "");
    likeBtn.title = likeInfo.likedByMe ? "Remove like (1 like per user)" : "Like article (1 like per user)";
    likeBtn.innerHTML = `${hubSvg("star")} ${likeInfo.count}${likeInfo.likedByMe ? " Liked" : ""}`;
    likeBtn.addEventListener("click", () => toggleArticleLikeOnce(art.id));

    row.append(readBtn, likeBtn); card.appendChild(row); feed.appendChild(card);
  });
}
document.getElementById("close-reader-modal")?.addEventListener("click", () => { document.getElementById("article-reader-modal").hidden = true; });

/* PART 1: LOCAL AI BOTS */
document.getElementById("bot-builder-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const access = document.getElementById("bot-access").value;
  if (access !== "free" && typeof window.requireSellerMembership === "function" && !window.requireSellerMembership()) return;
  if (typeof window.consumeDailyCredits === "function" && !(await window.consumeDailyCredits(1, "Publish Bot"))) return;
  const name = document.getElementById("bot-name").value.trim(), emoji = document.getElementById("bot-emoji").value.trim() || "AI";
  const role = document.getElementById("bot-role").value, guild = document.getElementById("bot-guild")?.value || "ai", greeting = document.getElementById("bot-greeting").value.trim();
  const price = access === "paid" ? Math.max(1, parseInt(document.getElementById("bot-price").value, 10) || 20) : 0;
  const rules = document.getElementById("bot-rules").value.trim().split("\n").map((l) => { const p = l.split("=>"); return p.length >= 2 ? { key: p[0].trim().toLowerCase(), reply: p.slice(1).join("=>").trim() } : null; }).filter((r) => r && r.key && r.reply);
  if (!name || !rules.length) { alert("Add at least 1 rule: keyword => reply"); return; }
  const h = getHubData(); if (!h.creatorPlans[state.user]) h.creatorPlans[state.user] = 25;
  const bot = { id: uid("bot_"), name, emoji, role, guild, creator: state.user, access, price, greeting, rules };
  h.bots.unshift(bot); saveHubData(h); e.target.reset(); document.getElementById("bot-emoji").value = "AI"; populateGuildDropdowns();
  renderBotsGrid(); selectBotForChat(bot.id);
});
function hasBotFullAccess(bot) {
  const u = getCurrentUserRecord(), owned = u ? u.ownedItems : [];
  return bot.creator === state.user || bot.access === "free" || (bot.access === "paid" && owned.includes(bot.id)) || (bot.access === "sub-only" && isSubscribedTo(bot.creator));
}
function renderBotsGrid() {
  const grid = document.getElementById("bots-grid"); if (!grid) return; grid.innerHTML = "";
  const q = hubState.marketSearch;
  const list = sortByOwnerMark(getHubData().bots.filter((b) =>
    (hubState.guildFilter === "all" || !b.guild || b.guild === hubState.guildFilter) &&
    (!q || b.name.toLowerCase().includes(q) || b.role.toLowerCase().includes(q) || b.creator.toLowerCase().includes(q))
  ));
  if (!list.length) { grid.appendChild(window.buildConfusedEmptyState(q || guildLabel(hubState.guildFilter), resetMarketFilters)); return; }
  list.forEach((bot) => {
    const unlocked = hasBotFullAccess(bot), marked = isOwnerMarked(bot.id);
    const card = document.createElement("div"); card.className = "ai-card" + (bot.id === hubState.activeBotId ? " selected" : "") + (marked ? " owner-marked-card" : "");
    card.innerHTML = `<div class="ai-card-info"><strong>${hubSvg("bot")} ${escapeHtml(bot.name)} ${marked ? `<span class="marked-badge">Pick</span>` : ""}</strong><small>@${escapeHtml(bot.creator)} • ${escapeHtml(guildLabel(bot.guild))} • ${Number(bot.rules.length)} rules</small></div><div class="price-badge ${unlocked ? "owned" : ""}">${unlocked ? (bot.access === "free" ? "FREE" : "UNLOCKED") : bot.access === "sub-only" ? "SUB-ONLY" : `${COIN_HTML} ${Number(bot.price) || 0}`}</div>`;
    card.addEventListener("click", () => selectBotForChat(bot.id)); grid.appendChild(card);
  });
}
function selectBotForChat(botId) {
  hubState.activeBotId = botId; renderBotsGrid();
  const bot = getHubData().bots.find((b) => b.id === botId); if (!bot) return;
  document.getElementById("active-bot-title").textContent = `${bot.name} (by @${bot.creator})`;
  document.getElementById("bot-chat-input").disabled = false; document.querySelector("#bot-chat-form button").disabled = false;
  if (!hubState.chatHistories[botId]) hubState.chatHistories[botId] = [{ who: "bot", text: bot.greeting }];
  renderBotChatLog(bot);
}
function renderBotChatLog(bot) {
  const log = document.getElementById("bot-chat-log"); log.innerHTML = "";
  (hubState.chatHistories[bot.id] || []).forEach((m) => { const d = document.createElement("div"); d.className = "chat-msg " + m.who; d.textContent = m.text; log.appendChild(d); });
  log.scrollTop = log.scrollHeight;
  document.getElementById("bot-trial-info").textContent = hasBotFullAccess(bot) ? "Full Access" : `Free Trial: ${Math.max(0, 2 - (hubState.botTrialsUsed[bot.id] || 0))}/2 left`;
}
document.getElementById("bot-chat-form")?.addEventListener("submit", (e) => {
  e.preventDefault(); const inp = document.getElementById("bot-chat-input"), text = inp.value.trim(), bot = getHubData().bots.find((b) => b.id === hubState.activeBotId);
  if (!bot || !text) return;
  if (!hasBotFullAccess(bot)) {
    const used = hubState.botTrialsUsed[bot.id] || 0;
    if (used >= 2) {
      if (bot.access === "sub-only") { if (!subscribeToCreator(bot.creator, getHubData().creatorPlans[bot.creator] || 25)) return; }
      else { if (!confirm(`Unlock ${bot.name} for ${bot.price} Crowns?\n\nAll digital purchases are final once delivered.`) || !purchaseWithStickers({ price: bot.price, sellerUsername: bot.creator, itemId: bot.id, label: `Bot: ${bot.name}`, cat: "bots" })) return; }
      renderBotsGrid();
    } else hubState.botTrialsUsed[bot.id] = used + 1;
  }
  const lower = text.toLowerCase(), match = bot.rules.find((r) => lower.includes(r.key));
  hubState.chatHistories[bot.id].push({ who: "user", text }, { who: "bot", text: match ? match.reply : `Ask about: ${bot.rules.map((r) => `"${r.key}"`).join(", ")}.` });
  inp.value = ""; renderBotChatLog(bot);
});

/* PART 4: OTHERS (APPS & WEBSITES) */
document.getElementById("showcase-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const price = Math.max(0, parseInt(document.getElementById("app-price").value, 10) || 0);
  if (price > 0 && typeof window.requireSellerMembership === "function" && !window.requireSellerMembership()) return;
  if (typeof window.consumeDailyCredits === "function" && !(await window.consumeDailyCredits(1, "Publish App"))) return;
  const title = document.getElementById("app-title").value.trim(), tag = document.getElementById("app-tag").value, guild = document.getElementById("app-guild")?.value || "web";
  const desc = document.getElementById("app-desc").value.trim();
  const rawUrl = document.getElementById("app-url").value.trim(), htmlCode = document.getElementById("app-html").value.trim();
  const url = rawUrl && typeof window.safeHttpUrl === "function" ? window.safeHttpUrl(rawUrl) : "";
  if (rawUrl && !url) { alert("Please enter a valid http:// or https:// URL."); return; }
  if (!title || !desc) return;
  const h = getHubData(); h.apps.unshift({ id: uid("app_"), title, creator: state.user, guild, tag, price, desc, url, htmlCode, upvotes: 1, comments: [] });
  saveHubData(h); e.target.reset(); populateGuildDropdowns(); renderShowcaseGrid();
});

function renderShowcaseGrid() {
  const grid = document.getElementById("showcase-grid"); if (!grid) return; grid.innerHTML = "";
  const h = getHubData(), u = getCurrentUserRecord(), owned = u ? u.ownedItems : [], q = hubState.marketSearch;
  const list = sortByOwnerMark(h.apps.filter((a) =>
    (hubState.guildFilter === "all" || !a.guild || a.guild === hubState.guildFilter) &&
    (!q || a.title.toLowerCase().includes(q) || a.desc.toLowerCase().includes(q) || a.tag.toLowerCase().includes(q))
  ));
  if (!list.length) { grid.appendChild(window.buildConfusedEmptyState(q || guildLabel(hubState.guildFilter), resetMarketFilters)); return; }

  list.forEach((app) => {
    const marked = isOwnerMarked(app.id), unlocked = app.creator === state.user || !app.price || app.price === 0 || owned.includes(app.id);
    const card = document.createElement("div"); card.className = "hub-card" + (marked ? " owner-marked-card" : "");
    card.innerHTML = `
      <div class="hub-card-top"><span class="tier-badge tier-Rare">${escapeHtml(app.tag)}</span>${app.isOfficial ? `<span class="official-badge">Official</span>` : ""}${marked ? `<span class="marked-badge">Owner's Pick</span>` : ""}<span class="price-badge ${unlocked ? "owned" : ""}">${unlocked ? (app.price > 0 ? "UNLOCKED" : "FREE") : `${COIN_HTML} ${Number(app.price) || 0}`}</span></div>
      <strong>${escapeHtml(app.title)}</strong>
      <small class="muted">By @${escapeHtml(app.creator)} • ${escapeHtml(guildLabel(app.guild))}</small>
      <p class="muted small">${escapeHtml(app.desc)}</p>`;

    const row = document.createElement("div"); row.className = "btn-row";
    if (!unlocked) {
      const buyBtn = document.createElement("button"); buyBtn.className = "btn btn-mini active"; buyBtn.innerHTML = `Unlock ${COIN_HTML} ${Number(app.price) || 0}`;
      buyBtn.addEventListener("click", () => { if (confirm(`Unlock "${app.title}" for ${app.price} Crowns?\n\nAll digital purchases are final once delivered.`) && purchaseWithStickers({ price: app.price, sellerUsername: app.isOfficial ? null : app.creator, itemId: app.id, label: `Build: ${app.title}`, isOfficial: !!app.isOfficial, cat: "others" })) renderShowcaseGrid(); });
      row.appendChild(buyBtn);
    } else {
      if (app.htmlCode) { const rb = document.createElement("button"); rb.className = "btn btn-mini active"; rb.innerHTML = `${hubSvg("play")} Run`; rb.addEventListener("click", () => { document.getElementById("preview-app-title").textContent = app.title; document.getElementById("preview-app-frame").srcdoc = app.htmlCode; document.getElementById("app-preview-modal").hidden = false; }); row.appendChild(rb); }
      const safeFile = typeof window.safeDownloadUrl === "function" ? window.safeDownloadUrl(app.fileUrl) : "";
      if (safeFile) { const dl = document.createElement("a"); dl.className = "btn btn-mini active"; dl.href = safeFile; dl.download = app.fileName || "drop"; dl.innerHTML = `${hubSvg("download")} File`; row.appendChild(dl); }
      const safeLink = typeof window.safeHttpUrl === "function" ? window.safeHttpUrl(app.url) : "";
      if (safeLink) { const lk = document.createElement("a"); lk.className = "btn btn-mini"; lk.href = safeLink; lk.target = "_blank"; lk.rel = "noopener noreferrer"; lk.textContent = "Open Link"; row.appendChild(lk); }
    }
    const up = document.createElement("button"); up.className = "btn btn-mini"; up.textContent = `+1 (${Number(app.upvotes) || 0})`;
    up.addEventListener("click", () => { const hub = getHubData(), t = hub.apps.find((x) => x.id === app.id); if (t) { t.upvotes++; saveHubData(hub); renderShowcaseGrid(); } });
    const tip = document.createElement("button"); tip.className = "btn btn-mini-accent"; tip.innerHTML = `Tip 10 ${COIN_HTML}`;
    tip.addEventListener("click", () => { if (app.creator !== state.user) purchaseWithStickers({ price: 10, sellerUsername: app.creator, itemId: null, label: `Tip: ${app.title}`, cat: "others" }); });
    row.append(up, tip); card.appendChild(row);

    const cBox = document.createElement("div"); cBox.className = "comments-box";
    (app.comments || []).slice(-3).forEach((cm) => { const l = document.createElement("div"); l.className = "comment-line"; l.innerHTML = `<strong>@${escapeHtml(cm.user)}:</strong> ${escapeHtml(cm.text)}`; cBox.appendChild(l); });
    const cForm = document.createElement("form"); cForm.className = "btn-row"; cForm.style.flexDirection = "row";
    const cInp = document.createElement("input"); cInp.type = "text"; cInp.placeholder = "Feedback..."; cInp.style.padding = "6px 8px"; cInp.style.fontSize = "0.78rem";
    const cBtn = document.createElement("button"); cBtn.type = "submit"; cBtn.className = "btn btn-mini"; cBtn.textContent = "Post"; cBtn.style.flex = "0";
    cForm.append(cInp, cBtn);
    cForm.addEventListener("submit", (ev) => { ev.preventDefault(); const txt = cInp.value.trim(); if (!txt) return; const hub = getHubData(), t = hub.apps.find((x) => x.id === app.id); if (t) { t.comments.push({ user: state.user, text: txt }); saveHubData(hub); renderShowcaseGrid(); } });
    cBox.appendChild(cForm); card.appendChild(cBox); grid.appendChild(card);
  });
}
document.getElementById("close-app-preview")?.addEventListener("click", () => { document.getElementById("preview-app-frame").srcdoc = ""; document.getElementById("app-preview-modal").hidden = true; });

/* PART 5: BUY & SELL GUILDS */
function renderGuildsMarketGrid() {
  const grid = document.getElementById("guilds-market-grid");
  if (!grid || typeof window.getServersData !== "function") return;
  grid.innerHTML = "";
  const data = window.getServersData(), q = hubState.marketSearch;
  const list = sortByOwnerMark(data.servers.filter((s) =>
    (hubState.guildFilter === "all" || s.guild === hubState.guildFilter) &&
    (!q || s.name.toLowerCase().includes(q) || guildLabel(s.guild).toLowerCase().includes(q) || s.owner.toLowerCase().includes(q))
  ));
  if (!list.length) { grid.appendChild(window.buildConfusedEmptyState(q || guildLabel(hubState.guildFilter), resetMarketFilters)); return; }

  list.forEach((srv) => {
    const marked = isOwnerMarked(srv.id), isOwner = srv.owner === state.user, isMember = isOwner || srv.members.includes(state.user);
    const saleType = srv.saleType || "free", price = Number(srv.price) || 0;
    const card = document.createElement("div"); card.className = "hub-card" + (marked ? " owner-marked-card" : "");
    const saleBadge = saleType === "ownership" ? `<span class="tier-badge tier-Rare">OWNERSHIP SALE</span>` : saleType === "pass" ? `<span class="tier-badge tier-Rare">VIP PASS</span>` : `<span class="tier-badge tier-Common">OPEN GUILD</span>`;
    card.innerHTML = `
      <div class="hub-card-top">${saleBadge}${marked ? `<span class="marked-badge">Owner's Pick</span>` : ""}<span class="price-badge ${isMember && saleType !== "ownership" ? "owned" : ""}">${price === 0 ? "FREE" : `${COIN_HTML} ${price}`}</span></div>
      <strong>${hubSvg("shield")} ${escapeHtml(srv.name)}</strong>
      <small class="muted">Owner: @${escapeHtml(srv.owner)} • ${escapeHtml(guildLabel(srv.guild))} • ${Number(srv.members.length)} members</small>
      <p class="muted small">${escapeHtml(srv.desc || "Guild server & workspace.")}</p>`;

    const row = document.createElement("div"); row.className = "btn-row";
    if (saleType === "ownership" && !isOwner) {
      const b = document.createElement("button"); b.className = "btn btn-mini active"; b.innerHTML = `Buy Ownership ${COIN_HTML} ${price}`;
      b.addEventListener("click", () => {
        const taxPct = getPlatformData().taxPercent ?? 30, tax = Math.max(1, Math.round(price * (taxPct / 100)));
        if (!confirm(`Buy FULL OWNERSHIP of "${srv.name}" for ${price} Crowns?\n(Seller gets ${price - tax} • Tax ${tax})\n\nAll digital purchases are final once delivered.`)) return;
        if (!purchaseWithStickers({ price, sellerUsername: srv.owner, itemId: srv.id, label: `Guild Ownership: ${srv.name}`, cat: "others" })) return;
        const sd = window.getServersData(), target = sd.servers.find((x) => x.id === srv.id);
        if (target) { target.owner = state.user; target.saleType = "pass"; if (!target.members.includes(state.user)) target.members.push(state.user); target.roles = target.roles || {}; target.roles[state.user] = "Guild Owner"; window.saveServersData(sd); }
        renderGuildsMarketGrid();
      });
      row.appendChild(b);
    } else if (saleType === "pass" && !isMember) {
      const b = document.createElement("button"); b.className = "btn btn-mini active"; b.innerHTML = `Buy Pass ${COIN_HTML} ${price}`;
      b.addEventListener("click", () => {
        if (!confirm(`Buy Pass for "${srv.name}" (${price} Crowns)?\n\nAll digital purchases are final once delivered.`)) return;
        if (!purchaseWithStickers({ price, sellerUsername: srv.owner, itemId: srv.id, label: `Guild Pass: ${srv.name}`, cat: "press" })) return;
        const sd = window.getServersData(), target = sd.servers.find((x) => x.id === srv.id);
        if (target && !target.members.includes(state.user)) { target.members.push(state.user); window.saveServersData(sd); }
        renderGuildsMarketGrid();
      });
      row.appendChild(b);
    } else {
      const b = document.createElement("button"); b.className = "btn btn-mini active"; b.innerHTML = `${hubSvg("chat")} Enter Guild`;
      b.addEventListener("click", () => {
        const sd = window.getServersData(), target = sd.servers.find((x) => x.id === srv.id);
        if (target && !target.members.includes(state.user)) { target.members.push(state.user); window.saveServersData(sd); }
        if (typeof window.openSpecificGuildServer === "function") window.openSpecificGuildServer(srv.id);
      });
      row.appendChild(b);
    }
    if (isOwner) {
      const st = document.createElement("button"); st.className = "btn btn-mini-accent"; st.textContent = saleType === "ownership" ? "For Sale" : "Sell Guild";
      st.addEventListener("click", () => {
        if (typeof window.requireSellerMembership === "function" && !window.requireSellerMembership()) return;
        const ask = parseInt(prompt(`Set Full Ownership Sale Price in Crowns for "${srv.name}":`, price || 150) || "0", 10);
        if (!ask || ask < 10) return;
        const sd = window.getServersData(), t = sd.servers.find((x) => x.id === srv.id);
        if (t) { t.saleType = "ownership"; t.price = ask; window.saveServersData(sd); renderGuildsMarketGrid(); }
      });
      row.appendChild(st);
    }
    card.appendChild(row); grid.appendChild(card);
  });
}

document.getElementById("guild-sell-form")?.addEventListener("submit", async (e) => {
  e.preventDefault(); if (typeof window.getServersData !== "function") return;
  const saleType = document.getElementById("gs-sale-type").value;
  if (saleType !== "free" && typeof window.requireSellerMembership === "function" && !window.requireSellerMembership()) return;
  if (typeof window.consumeDailyCredits === "function" && !(await window.consumeDailyCredits(1, "Publish Guild"))) return;
  const name = document.getElementById("gs-name").value.trim(), icon = document.getElementById("gs-icon").value.trim() || "G", guild = document.getElementById("gs-prof").value;
  const desc = document.getElementById("gs-desc").value.trim();
  const price = saleType === "free" ? 0 : Math.max(5, parseInt(document.getElementById("gs-price").value, 10) || 25);
  if (!name || !desc) return;
  const d = window.getServersData();
  d.servers.unshift({ id: uid("srv_"), name, icon, guild, owner: state.user, saleType, price, desc, boosts: 0, members: [state.user], roles: { [state.user]: "Guild Owner" } });
  window.saveServersData(d); e.target.reset(); populateGuildDropdowns(); renderGuildsMarketGrid();
});

/* CREATOR ANALYTICS */
document.getElementById("an-go-sell-btn")?.addEventListener("click", () => showView("sellers"));
function renderCreatorAnalytics() {
  const u = getCurrentUserRecord(), p = getPlatformData(), h = getHubData(); if (!u) return;
  const net = u.earnedStickers || 0, tax = u.taxPaidTotal || 0, sales = u.salesCount || 0, subRate = h.creatorPlans[state.user] || 25;
  let subs = 0; Object.values(h.subscriptions).forEach((l) => { if (Array.isArray(l) && l.includes(state.user)) subs++; });
  const myDesigns = p.marketItems.filter((x) => x.seller === state.user), myPacks = p.packs.filter((x) => x.seller === state.user);
  const myArticles = h.articles.filter((x) => x.author === state.user), myBots = h.bots.filter((x) => x.creator === state.user), myApps = h.apps.filter((x) => x.creator === state.user);

  let engagement = 0; myArticles.forEach((a) => (engagement += getArticleLikeInfo(a).count)); myApps.forEach((a) => (engagement += (a.upvotes || 0) + (a.comments ? a.comments.length : 0)));
  document.getElementById("an-net-earned").innerHTML = `${net} ${COIN_HTML}`;
  document.getElementById("an-tax-paid").textContent = `${p.taxPercent ?? 30}% stickore tax: ${tax} • Sandbox`;
  document.getElementById("an-total-sales").textContent = sales;
  document.getElementById("an-sub-count").textContent = subs;
  document.getElementById("an-sub-rate").textContent = `Plan: ${subRate} Crowns`;
  document.getElementById("an-engagement").textContent = engagement;

  const canvas = document.getElementById("an-chart"), ctx = canvas.getContext("2d"); ctx.clearRect(0, 0, canvas.width, canvas.height);
  const ce = u.catEarnings || { bots: 0, press: 0, designs: 0, others: 0 };
  const bars = [{ label: "AI Bots", val: ce.bots, color: "#0a84ff" }, { label: "Newsstand", val: ce.press, color: "#30d158" }, { label: "Designs & Packs", val: ce.designs, color: "#ffd60a" }, { label: "Apps & Guilds", val: ce.others, color: "#bf5af2" }];
  const maxVal = Math.max(20, ...bars.map((b) => b.val));
  ctx.strokeStyle = "rgba(255,255,255,0.08)"; ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { const y = 26 + (i * 156) / 4; ctx.beginPath(); ctx.moveTo(42, y); ctx.lineTo(canvas.width - 20, y); ctx.stroke(); }
  const slotW = (canvas.width - 70) / bars.length;
  bars.forEach((b, i) => {
    const bw = Math.min(72, slotW * 0.52), bh = Math.max(4, (b.val / maxVal) * 152), x = 52 + i * slotW + (slotW - bw) / 2, y = 182 - bh;
    ctx.fillStyle = b.color; ctx.beginPath(); ctx.roundRect(x, y, bw, bh, 8); ctx.fill();
    ctx.fillStyle = "#f5f5f7"; ctx.font = "bold 12px system-ui"; ctx.textAlign = "center"; ctx.fillText(`${b.val}`, x + bw / 2, y - 8);
    ctx.fillStyle = "#a1a1aa"; ctx.font = "12px system-ui"; ctx.fillText(b.label, x + bw / 2, 212);
  });
  ctx.textAlign = "left";

  const table = document.getElementById("an-top-table"); table.innerHTML = "";
  const items = [
    ...myDesigns.map((d) => ({ name: d.title, sub: `Design • ${guildLabel(d.guild)} • ${d.price} Crowns` })),
    ...myPacks.map((pk) => ({ name: pk.title, sub: `Pack • ${pk.price} Crowns` })),
    ...myArticles.map((a) => ({ name: a.title, sub: `${a.journal || a.topic} • ${getArticleLikeInfo(a).count} Likes` })),
    ...myBots.map((b) => ({ name: b.name, sub: `AI Bot • ${b.access}` })),
    ...myApps.map((ap) => ({ name: ap.title, sub: `${ap.tag} • ${ap.upvotes} Upvotes` })),
  ];
  if (!items.length) { table.innerHTML = `<div class="muted small">Publish in Marketplace to see your top content here.</div>`; return; }
  items.slice(0, 8).forEach((it) => { const r = document.createElement("div"); r.className = "layer-row"; r.innerHTML = `<div class="layer-meta"><strong>${escapeHtml(it.name)}</strong><span class="muted small">${escapeHtml(it.sub)}</span></div>`; table.appendChild(r); });
}

window.onHubViewChange = function (viewName) {
  if (viewName === "sellers") { renderGuildFilterBar(); syncMySubPlanUI(); renderCreatorsSubGrid(); renderArticlesFeed(); renderBotsGrid(); renderShowcaseGrid(); renderGuildsMarketGrid(); }
  if (viewName === "analytics") renderCreatorAnalytics();
};

populateGuildDropdowns();
