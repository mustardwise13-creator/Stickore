/* =========================================================
   servers.js — Polished Guild Servers, Channels & Threads
   ========================================================= */

const STORAGE_SERVERS_KEY = "stickore_servers_v1";

function srvSvg(name) {
  if (typeof window.uiIcon === "function") return window.uiIcon(name);
  return `<svg class="ui-ico" aria-hidden="true"><use href="#ico-${name}"></use></svg>`;
}

const GUILD_ICON_MAP = {
  game: "play",
  arch: "ruler",
  ai: "bot",
  art: "palette",
  writers: "pen",
  web: "code",
  audio: "zap",
  film: "camera",
  hardware: "tools",
  brand: "sparkle",
};

const AVATAR_PALETTE = [
  "#6366f1", "#0ea5e9", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#14b8a6", "#f43f5e",
];

const REACTION_PRESETS = [
  { id: "up", label: "+1" },
  { id: "star", label: "Star" },
  { id: "idea", label: "Idea" },
  { id: "ship", label: "Ship" },
];

window.STICKORE_PROFESSIONS = [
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

const SERVER_CHANNELS = [
  { id: "campfire",     label: "#campfire",     desc: "Guild chat & introductions.",          emptyHint: "Say hello and share what you are working on this week." },
  { id: "brain-dump",   label: "#brain-dump",   desc: "Fast notes, ideas & screenshots.",     emptyHint: "Paste a rough thought or screenshot (Ctrl+V) before you forget it." },
  { id: "wip-critique", label: "#wip-critique", desc: "Share work-in-progress for feedback.", emptyHint: "Drop a draft, frame, or mockup and tell people what feedback you want." },
  { id: "collabs",      label: "#collabs",      desc: "Find teammates across guilds.",        emptyHint: "Pitch a collaboration and mention the roles you need." },
  { id: "drops",        label: "#drops",        desc: "Finished work & market launches.",     emptyHint: "Announce a finished launch, pack, app, or issue." },
  { id: "bounties",     label: "#bounties",     desc: "Task bounties & Crown awards.",        emptyHint: "Post a task with a Crown reward and pick a winner in its thread." },
];

const srvState = {
  activeServerId: "srv_arch",
  activeChannelId: "campfire",
  showPinned: false,
  showMembers: false,
  showSearch: false,
  searchQuery: "",
  mobileNavOpen: false,
  pendingImageSrc: "",
  forkSource: null,
  editingMsgId: null,
  openThreads: {},
};

function escSrv(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getAvatarColor(name) {
  const s = String(name || "u");
  let hash = 0;
  for (let i = 0; i < s.length; i++) hash = ((hash << 5) - hash + s.charCodeAt(i)) | 0;
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

function getServersData() {
  try {
    const raw = JSON.parse(storeGet(STORAGE_SERVERS_KEY));
    if (raw && Array.isArray(raw.servers) && raw.servers.length >= 1) {
      if (!Array.isArray(raw.messages)) raw.messages = [];
      raw.messages.forEach((m) => {
        if (!Array.isArray(m.replies)) m.replies = [];
        if (!m.reactions || typeof m.reactions !== "object") m.reactions = {};
      });
      return raw;
    }
  } catch {}

  const seeded = {
    servers: [
      { id: "srv_game", name: "Game Devs & Interactive Guild", icon: "play", guild: "game", owner: "rohan", saleType: "pass", price: 25, desc: "Playable HTML/JS mini-games, shaders & game jams.", boosts: 1, members: ["rohan", "kuro"], roles: { rohan: "Guild Lead" } },
      { id: "srv_arch", name: "Architects & Spatial Guild", icon: "ruler", guild: "arch", owner: "maya", saleType: "free", price: 0, desc: "HandScale 1cm real-object spatial layouts & mockups.", boosts: 1, members: ["maya", "rohan"], roles: { maya: "Guild Lead" } },
      { id: "srv_ai",   name: "AI Bot & Agent Forge", icon: "bot", guild: "ai", owner: "kuro", saleType: "pass", price: 35, desc: "Prompt bots, rule agents & adaptive style generators.", boosts: 0, members: ["kuro", "maya"], roles: { kuro: "Architect" } },
      { id: "srv_art",  name: "2D/3D, Stickers & Merch Guild", icon: "palette", guild: "art", owner: "zara", saleType: "ownership", price: 220, desc: "Full Guild Ownership for sale. Active sticker & pack artists.", boosts: 0, members: ["zara", "maya"], roles: { zara: "Creator" } },
      { id: "srv_writ", name: "Writers & Educators Guild", icon: "pen", guild: "writers", owner: "maya", saleType: "free", price: 0, desc: "School newspapers, magazines & study note writers.", boosts: 0, members: ["maya"], roles: { maya: "Editor" } },
      { id: "srv_web",  name: "Web, App & Tool Makers", icon: "code", guild: "web", owner: "rohan", saleType: "pass", price: 20, desc: "Browser micro-tools, calculators & sandboxed web apps.", boosts: 0, members: ["rohan"], roles: { rohan: "Builder" } },
      { id: "srv_aud",  name: "Audio, Music & Voice Guild", icon: "zap", guild: "audio", owner: "kuro", saleType: "pass", price: 30, desc: "SFX stems, loops & voiceovers for indie creators.", boosts: 0, members: ["kuro"], roles: { kuro: "Producer" } },
      { id: "srv_film", name: "Filmmakers & Motion Guild", icon: "camera", guild: "film", owner: "zara", saleType: "free", price: 0, desc: "Short animations, trailers & motion graphics critique.", boosts: 0, members: ["zara"], roles: { zara: "Director" } },
      { id: "srv_robo", name: "Hardware & Rescue Robotics Lab", icon: "tools", guild: "hardware", owner: "rohan", saleType: "ownership", price: 180, desc: "Arduino, sensors & rescue robotics blueprints.", boosts: 0, members: ["rohan"], roles: { rohan: "Maker" } },
      { id: "srv_brnd", name: "Brand, UI/UX & Growth Guild", icon: "sparkle", guild: "brand", owner: "maya", saleType: "pass", price: 40, desc: "Clean UI kits, logos & creator growth playbooks.", boosts: 0, members: ["maya"], roles: { maya: "Designer" } },
    ],
    messages: [
      {
        id: "m_1", serverId: "srv_arch", channelId: "campfire", author: "maya", role: "Guild Lead",
        text: "Welcome to Architects & Spatial Guild! Use HandScale in My Space to measure real objects and export 1cm grids.",
        imgSrc: "", pinned: true, forkedFrom: null, time: "10:15 AM", reactions: { up: ["rohan"] },
        replies: [{ author: "rohan", text: "The tilted straight-line calibration made my notebook super accurate." }],
      },
      {
        id: "m_2", serverId: "srv_arch", channelId: "brain-dump", author: "rohan", role: "Builder",
        text: "Idea: Minimalist Cyber Blueprint Bag Patch — matte dark navy with crisp 1cm grid lines.",
        imgSrc: "", pinned: false, forkedFrom: null, time: "11:02 AM", reactions: { idea: ["maya"] }, replies: [],
      },
      {
        id: "m_3", serverId: "srv_game", channelId: "bounties", author: "kuro", role: "Builder",
        text: "BOUNTY (20 Crowns): Need a clean neon SVG badge for a 2D Space Dodger game! Reply in thread.",
        imgSrc: "", pinned: false, forkedFrom: null, time: "12:30 PM", reactions: {}, bountyAwarded: false, replies: [],
      },
    ],
  };
  storeSet(STORAGE_SERVERS_KEY, JSON.stringify(seeded));
  return seeded;
}

function saveServersData(d) { storeSet(STORAGE_SERVERS_KEY, JSON.stringify(d)); }
window.getServersData = getServersData;
window.saveServersData = saveServersData;

function getGuildName(id) { return window.STICKORE_PROFESSIONS.find((g) => g.id === id)?.name || "All Guilds"; }
function getUserServerRole(srv) {
  if (!srv || !state.user) return "Guest";
  if (srv.owner === state.user) return "Guild Owner";
  return srv.roles?.[state.user] || (srv.members.includes(state.user) ? "Member" : "Visitor");
}

function renderServerRail() {
  const rail = document.getElementById("srv-icon-rail"), data = getServersData();
  if (!rail) return;
  rail.innerHTML = "";
  data.servers.forEach((srv) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "srv-icon-btn" + (srv.id === srvState.activeServerId ? " active" : "");
    btn.title = `${srv.name} (${getGuildName(srv.guild)})`;
    btn.innerHTML = srvSvg(GUILD_ICON_MAP[srv.guild] || "shield");
    btn.addEventListener("click", () => {
      srvState.activeServerId = srv.id;
      srvState.forkSource = null;
      srvState.editingMsgId = null;
      srvState.searchQuery = "";
      renderServersWorkspace();
    });
    rail.appendChild(btn);
  });
  const addBtn = document.createElement("button");
  addBtn.type = "button";
  addBtn.className = "srv-icon-btn add-srv";
  addBtn.title = "Create New Guild Server";
  addBtn.textContent = "+";
  addBtn.addEventListener("click", () => {
    document.getElementById("new-srv-guild").innerHTML = window.STICKORE_PROFESSIONS.map((g) => `<option value="${escSrv(g.id)}">${escSrv(g.name)}</option>`).join("");
    const descEl = document.getElementById("new-srv-desc"); if (descEl) descEl.value = "";
    document.getElementById("create-server-modal").hidden = false;
  });
  rail.appendChild(addBtn);
}

function renderMembersDrawer(srv) {
  const drawer = document.getElementById("srv-members-drawer");
  const list = document.getElementById("srv-members-list");
  if (!drawer || !list) return;
  drawer.hidden = !srvState.showMembers;
  if (!srvState.showMembers) return;

  const users = typeof window.getUsers === "function" ? window.getUsers() : {};
  const allNames = Array.from(new Set([srv.owner, ...(srv.members || [])])).filter(Boolean);
  list.innerHTML = "";

  allNames.forEach((uname) => {
    const rec = users[uname] || {};
    const role = uname === srv.owner ? "Owner" : (srv.roles?.[uname] || "Member");
    const row = document.createElement("div");
    row.className = "srv-member-row";
    const initial = escSrv(uname.slice(0, 1).toUpperCase() || "?");
    const exp = rec.expLevel ? ` · ${escSrv(rec.expLevel)}` : "";
    const bio = rec.bio ? `<div class="muted small" style="margin-top:2px;">${escSrv(rec.bio)}</div>` : "";
    row.innerHTML = `
      <span class="srv-avatar sm" style="background:${getAvatarColor(uname)}">${initial}</span>
      <div style="min-width:0;flex:1;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <strong>@${escSrv(uname)}</strong>
          <span class="official-badge">${escSrv(role)}</span>
        </div>
        <div class="muted small">${escSrv(getGuildName(srv.guild))}${exp}</div>
        ${bio}
      </div>
    `;
    list.appendChild(row);
  });
}

function toggleReaction(msgId, reactId) {
  if (!state.user) return;
  const d = getServersData();
  const m = d.messages.find((x) => x.id === msgId);
  if (!m) return;
  if (!m.reactions || typeof m.reactions !== "object") m.reactions = {};
  const list = Array.isArray(m.reactions[reactId]) ? m.reactions[reactId] : [];
  if (list.includes(state.user)) m.reactions[reactId] = list.filter((u) => u !== state.user);
  else m.reactions[reactId] = [...list, state.user];
  saveServersData(d);
  renderServersWorkspace(true);
}

function renderServersWorkspace(keepScroll = false) {
  renderServerRail();
  const data = getServersData();
  const srv = data.servers.find((s) => s.id === srvState.activeServerId) || data.servers[0];
  if (!srv) return;
  srvState.activeServerId = srv.id;

  const shell = document.getElementById("srv-shell");
  if (shell) shell.classList.toggle("srv-mobile-open", srvState.mobileNavOpen);

  const isMember = srv.members.includes(state.user) || srv.owner === state.user;
  document.getElementById("srv-header-name").innerHTML = `${srvSvg(GUILD_ICON_MAP[srv.guild] || "shield")} ${escSrv(srv.name)}`;
  const metaParts = [getGuildName(srv.guild)];
  if (srv.boosts) metaParts.push(`${Number(srv.boosts)} boost${srv.boosts === 1 ? "" : "s"}`);
  document.getElementById("srv-header-guild").textContent = metaParts.join(" · ");
  document.getElementById("srv-role-pill").textContent = getUserServerRole(srv);

  const memberCountEl = document.getElementById("srv-member-count");
  if (memberCountEl) {
    const uniq = new Set([srv.owner, ...(srv.members || [])].filter(Boolean));
    memberCountEl.textContent = uniq.size;
  }

  const joinBtn = document.getElementById("srv-join-btn");
  joinBtn.textContent = srv.owner === state.user ? "Owner" : isMember ? "Joined" : "Join";
  joinBtn.disabled = srv.owner === state.user;
  joinBtn.classList.toggle("active", isMember);

  const chList = document.getElementById("srv-channels-list");
  chList.innerHTML = "";
  SERVER_CHANNELS.forEach((ch) => {
    const count = data.messages.filter((m) => m.serverId === srv.id && m.channelId === ch.id).length;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "srv-ch-btn" + (ch.id === srvState.activeChannelId ? " active" : "");
    b.innerHTML = `<span>${escSrv(ch.label)}</span>${count > 0 ? `<span class="srv-ch-count">${count}</span>` : ""}`;
    b.addEventListener("click", () => {
      srvState.activeChannelId = ch.id;
      srvState.editingMsgId = null;
      srvState.mobileNavOpen = false;
      renderServersWorkspace();
    });
    chList.appendChild(b);
  });

  const activeCh = SERVER_CHANNELS.find((c) => c.id === srvState.activeChannelId) || SERVER_CHANNELS[0];
  document.getElementById("srv-active-channel").textContent = activeCh.label;
  document.getElementById("srv-channel-desc").textContent = activeCh.desc;
  const msgInp = document.getElementById("srv-msg-input");
  if (msgInp) msgInp.placeholder = `Message ${activeCh.label} (Enter to send, Shift+Enter newline)`;

  const searchBar = document.getElementById("srv-search-bar");
  if (searchBar) searchBar.hidden = !srvState.showSearch;

  const allChMsgs = data.messages.filter((m) => m.serverId === srv.id && m.channelId === activeCh.id);
  const q = srvState.searchQuery.trim().toLowerCase();
  const msgs = q ? allChMsgs.filter((m) => (m.text || "").toLowerCase().includes(q) || (m.author || "").toLowerCase().includes(q)) : allChMsgs;
  const pinned = allChMsgs.filter((m) => m.pinned);

  document.getElementById("srv-pin-count").textContent = pinned.length;
  const pinBar = document.getElementById("srv-pinned-bar");
  pinBar.hidden = !srvState.showPinned || !pinned.length;
  pinBar.innerHTML = pinned.map((p) => `<div class="srv-pin-item">${srvSvg("pin")} <strong>@${escSrv(p.author)}:</strong> <span>${escSrv(p.text)}</span></div>`).join("");

  renderMembersDrawer(srv);

  const feed = document.getElementById("srv-messages-feed");
  const prevScroll = feed.scrollTop;
  feed.innerHTML = "";

  if (!msgs.length) {
    feed.innerHTML = `
      <div class="srv-empty-state">
        <span class="srv-empty-ico">${srvSvg(GUILD_ICON_MAP[srv.guild] || "chat")}</span>
        <strong>${q ? `No matches for "${escSrv(q)}"` : `Welcome to ${escSrv(activeCh.label)}`}</strong>
        <p class="muted small">${q ? "Try a different keyword or clear the search." : escSrv(activeCh.emptyHint)}</p>
      </div>`;
    return;
  }

  msgs.forEach((m) => {
    const isMine = m.author === state.user;
    const canDelete = isMine || srv.owner === state.user;
    const card = document.createElement("div");
    card.className = "srv-msg-card" + (activeCh.id === "bounties" ? " is-bounty" : "") + (m.pinned ? " is-pinned" : "");

    const forkHtml = m.forkedFrom ? `<div class="srv-fork-tag">${srvSvg("layers")} Remixed from @${escSrv(m.forkedFrom)}</div>` : "";
    const safeImg = typeof window.safeImgUrl === "function" ? window.safeImgUrl(m.imgSrc) : "";
    const imgHtml = safeImg ? `<img class="srv-msg-img" data-lightbox-src="${escSrv(safeImg)}" src="${escSrv(safeImg)}" alt="Shared image" title="Click to enlarge"/>` : "";
    const initial = escSrv((m.author || "?").slice(0, 1).toUpperCase());
    const editedTag = m.edited ? `<span class="muted small">(edited)</span>` : "";

    card.innerHTML = `
      <div class="srv-msg-layout">
        <span class="srv-avatar" style="background:${getAvatarColor(m.author)}">${initial}</span>
        <div class="srv-msg-body">
          <div class="srv-msg-head">
            <div class="srv-msg-author-line">
              <strong>@${escSrv(m.author)}</strong>
              <span class="official-badge">${escSrv(m.role || "Builder")}</span>
              <span class="muted small">${escSrv(m.time)}</span>
              ${editedTag}
              ${m.bountyAwarded ? `<span class="marked-badge">Awarded</span>` : ""}
            </div>
            <div class="srv-msg-actions"></div>
          </div>
          ${forkHtml}
          <div class="srv-msg-text-slot"></div>
          ${imgHtml}
          <div class="srv-reactions-row"></div>
        </div>
      </div>`;

    const textSlot = card.querySelector(".srv-msg-text-slot");
    if (srvState.editingMsgId === m.id) {
      const editForm = document.createElement("form");
      editForm.className = "srv-edit-form";
      const editTa = document.createElement("textarea");
      editTa.rows = 2;
      editTa.value = m.text || "";
      const editBtns = document.createElement("div");
      editBtns.className = "btn-row";
      editBtns.style.justifyContent = "flex-end";
      const saveB = document.createElement("button"); saveB.type = "submit"; saveB.className = "btn btn-primary btn-mini"; saveB.textContent = "Save"; saveB.style.flex = "0";
      const cancelB = document.createElement("button"); cancelB.type = "button"; cancelB.className = "btn btn-secondary btn-mini"; cancelB.textContent = "Cancel"; cancelB.style.flex = "0";
      cancelB.addEventListener("click", () => { srvState.editingMsgId = null; renderServersWorkspace(true); });
      editForm.addEventListener("submit", (ev) => {
        ev.preventDefault();
        const nextTxt = editTa.value.trim();
        if (!nextTxt && !m.imgSrc) return;
        const d = getServersData(), target = d.messages.find((x) => x.id === m.id);
        if (target && target.author === state.user) { target.text = nextTxt; target.edited = true; saveServersData(d); }
        srvState.editingMsgId = null;
        renderServersWorkspace(true);
      });
      editBtns.append(cancelB, saveB);
      editForm.append(editTa, editBtns);
      textSlot.appendChild(editForm);
    } else if (m.text) {
      const textDiv = document.createElement("div");
      textDiv.className = "srv-msg-text";
      textDiv.textContent = m.text;
      textSlot.appendChild(textDiv);
    }

    const imgEl = card.querySelector(".srv-msg-img");
    if (imgEl && safeImg) {
      imgEl.addEventListener("click", () => openImageLightbox(safeImg));
    }

    const acts = card.querySelector(".srv-msg-actions");
    const pinBtn = document.createElement("button"); pinBtn.type = "button"; pinBtn.className = "btn btn-mini" + (m.pinned ? " active" : "");
    pinBtn.innerHTML = srvSvg("pin"); pinBtn.title = m.pinned ? "Unpin" : "Pin";
    pinBtn.addEventListener("click", () => { const d = getServersData(), t = d.messages.find((x) => x.id === m.id); if (t) { t.pinned = !t.pinned; saveServersData(d); renderServersWorkspace(true); } });

    const thBtn = document.createElement("button"); thBtn.type = "button"; thBtn.className = "btn btn-mini" + (srvState.openThreads[m.id] ? " active" : "");
    thBtn.innerHTML = `${srvSvg("chat")} ${m.replies.length}`; thBtn.title = "Replies";
    thBtn.addEventListener("click", () => { srvState.openThreads[m.id] = !srvState.openThreads[m.id]; renderServersWorkspace(true); });

    const forkBtn = document.createElement("button"); forkBtn.type = "button"; forkBtn.className = "btn btn-mini";
    forkBtn.innerHTML = srvSvg("layers"); forkBtn.title = "Remix idea";
    forkBtn.addEventListener("click", () => {
      srvState.forkSource = { id: m.id, author: m.author, text: m.text };
      document.getElementById("srv-fork-banner").hidden = false;
      document.getElementById("srv-fork-text").textContent = `Remixing @${m.author}'s idea`;
      if (msgInp) { msgInp.value = m.text || ""; autoGrowComposer(); msgInp.focus(); }
    });

    const promoBtn = document.createElement("button"); promoBtn.type = "button"; promoBtn.className = "btn btn-mini-accent";
    promoBtn.innerHTML = srvSvg("rocket"); promoBtn.title = "Promote to Marketplace";
    promoBtn.addEventListener("click", () => {
      if (typeof window.promoteIdeaToMarketplace === "function") {
        window.promoteIdeaToMarketplace({ title: (m.text || "Guild Idea").slice(0, 42), desc: m.text || "", guild: srv.guild, imgSrc: safeImg });
      }
    });

    acts.append(pinBtn, thBtn, forkBtn, promoBtn);

    if (isMine) {
      const edBtn = document.createElement("button"); edBtn.type = "button"; edBtn.className = "btn btn-mini";
      edBtn.innerHTML = srvSvg("pen"); edBtn.title = "Edit";
      edBtn.addEventListener("click", () => { srvState.editingMsgId = m.id; renderServersWorkspace(true); });
      acts.appendChild(edBtn);
    }
    if (canDelete) {
      const delBtn = document.createElement("button"); delBtn.type = "button"; delBtn.className = "btn btn-mini btn-danger-mini";
      delBtn.innerHTML = srvSvg("trash"); delBtn.title = "Delete";
      delBtn.addEventListener("click", () => {
        if (!confirm("Delete this message?")) return;
        const d = getServersData(); d.messages = d.messages.filter((x) => x.id !== m.id);
        saveServersData(d); renderServersWorkspace(true);
      });
      acts.appendChild(delBtn);
    }

    // Reactions row
    const reactRow = card.querySelector(".srv-reactions-row");
    REACTION_PRESETS.forEach((rp) => {
      const usersList = Array.isArray(m.reactions?.[rp.id]) ? m.reactions[rp.id] : [];
      const mine = state.user && usersList.includes(state.user);
      const rb = document.createElement("button");
      rb.type = "button";
      rb.className = "srv-react-pill" + (mine ? " active" : "") + (usersList.length === 0 ? " subtle" : "");
      rb.textContent = usersList.length > 0 ? `${rp.label} ${usersList.length}` : rp.label;
      rb.addEventListener("click", () => toggleReaction(m.id, rp.id));
      reactRow.appendChild(rb);
    });

    // Thread replies
    if (srvState.openThreads[m.id]) {
      const tBox = document.createElement("div");
      tBox.className = "srv-thread-box";
      m.replies.forEach((r) => {
        const line = document.createElement("div");
        line.className = "comment-line";
        line.innerHTML = `<strong>@${escSrv(r.author)}:</strong> ${escSrv(r.text)}`;
        if (activeCh.id === "bounties" && m.author === state.user && r.author !== state.user && !m.bountyAwarded) {
          const awBtn = document.createElement("button");
          awBtn.type = "button";
          awBtn.className = "btn btn-mini-accent";
          awBtn.style.marginLeft = "8px";
          awBtn.innerHTML = `${srvSvg("star")} Award`;
          awBtn.addEventListener("click", () => {
            const rawAmt = prompt(`Award Crowns to @${r.author} for this bounty:`, "20");
            const amt = Math.max(1, parseInt(rawAmt || "0", 10) || 0);
            if (!rawAmt || amt <= 0) return;
            if (!purchaseWithStickers({ price: amt, sellerUsername: r.author, itemId: null, label: `Bounty Award`, cat: "others" })) return;
            const d = getServersData(), target = d.messages.find((x) => x.id === m.id);
            if (target) { target.bountyAwarded = true; saveServersData(d); }
            renderServersWorkspace(true);
          });
          line.appendChild(awBtn);
        }
        tBox.appendChild(line);
      });
      const tForm = document.createElement("form");
      tForm.className = "btn-row";
      tForm.style.flexDirection = "row";
      const tInp = document.createElement("input");
      tInp.type = "text";
      tInp.placeholder = "Reply in thread...";
      tInp.style.padding = "7px 10px";
      tInp.style.fontSize = "0.8rem";
      const tSend = document.createElement("button");
      tSend.type = "submit";
      tSend.className = "btn btn-mini active";
      tSend.textContent = "Reply";
      tSend.style.flex = "0";
      tForm.append(tInp, tSend);
      tForm.addEventListener("submit", (ev) => {
        ev.preventDefault();
        const txt = tInp.value.trim();
        if (!txt) return;
        const d = getServersData(), target = d.messages.find((x) => x.id === m.id);
        if (target) { target.replies.push({ author: state.user, text: txt }); saveServersData(d); renderServersWorkspace(true); }
      });
      tBox.appendChild(tForm);
      card.querySelector(".srv-msg-body").appendChild(tBox);
    }

    feed.appendChild(card);
  });

  if (keepScroll) feed.scrollTop = prevScroll;
  else feed.scrollTop = feed.scrollHeight;
}

function openImageLightbox(src) {
  const modal = document.getElementById("srv-lightbox-modal");
  const img = document.getElementById("srv-lightbox-img");
  if (!modal || !img) return;
  img.src = src;
  modal.hidden = false;
}
document.getElementById("srv-lightbox-close")?.addEventListener("click", () => { document.getElementById("srv-lightbox-modal").hidden = true; });
document.getElementById("srv-lightbox-modal")?.addEventListener("click", (e) => { if (e.target.id === "srv-lightbox-modal") e.target.hidden = true; });

function autoGrowComposer() {
  const ta = document.getElementById("srv-msg-input");
  if (!ta) return;
  ta.style.height = "auto";
  ta.style.height = Math.min(ta.scrollHeight, 120) + "px";
}

function handlePastedOrPickedImage(file) {
  if (!file || !file.type.startsWith("image/")) return;
  const r = new FileReader();
  r.onload = (ev) => {
    const safe = typeof window.safeImgUrl === "function" ? window.safeImgUrl(ev.target.result) : "";
    if (!safe) { alert("Unsupported image format."); return; }
    srvState.pendingImageSrc = safe;
    const prev = document.getElementById("srv-paste-preview");
    const img = document.getElementById("srv-paste-img");
    if (img) img.src = safe;
    if (prev) prev.hidden = false;
  };
  r.readAsDataURL(file);
}

document.getElementById("srv-join-btn")?.addEventListener("click", () => {
  const d = getServersData(), srv = d.servers.find((s) => s.id === srvState.activeServerId);
  if (!srv || srv.owner === state.user) return;
  if (srv.members.includes(state.user)) srv.members = srv.members.filter((u) => u !== state.user);
  else srv.members.push(state.user);
  saveServersData(d);
  renderServersWorkspace(true);
});

document.getElementById("srv-boost-btn")?.addEventListener("click", () => {
  const d = getServersData(), srv = d.servers.find((s) => s.id === srvState.activeServerId);
  if (!srv) return;
  if (!confirm(`Boost "${srv.name}" for 30 Crowns?`)) return;
  if (!purchaseWithStickers({ price: 30, sellerUsername: null, itemId: null, label: `Server Boost: ${srv.name}`, isOfficial: true })) return;
  srv.boosts = (srv.boosts || 0) + 1;
  if (!srv.roles) srv.roles = {};
  srv.roles[state.user] = "VIP Booster";
  saveServersData(d);
  renderServersWorkspace(true);
});

document.getElementById("srv-open-space-btn")?.addEventListener("click", () => {
  const d = getServersData(), srv = d.servers.find((s) => s.id === srvState.activeServerId);
  if (srv && typeof window.openGuildSpace === "function") window.openGuildSpace(srv.guild);
  else if (typeof window.showView === "function") window.showView("spaces");
});

document.getElementById("srv-toggle-pins-btn")?.addEventListener("click", () => { srvState.showPinned = !srvState.showPinned; renderServersWorkspace(true); });
document.getElementById("srv-toggle-members-btn")?.addEventListener("click", () => { srvState.showMembers = !srvState.showMembers; renderServersWorkspace(true); });
document.getElementById("srv-search-toggle-btn")?.addEventListener("click", () => {
  srvState.showSearch = !srvState.showSearch;
  if (!srvState.showSearch) srvState.searchQuery = "";
  renderServersWorkspace(true);
  if (srvState.showSearch) document.getElementById("srv-search-input")?.focus();
});
document.getElementById("srv-search-input")?.addEventListener("input", (e) => { srvState.searchQuery = e.target.value; renderServersWorkspace(true); });
document.getElementById("srv-search-clear-btn")?.addEventListener("click", () => {
  srvState.searchQuery = "";
  const inp = document.getElementById("srv-search-input"); if (inp) inp.value = "";
  renderServersWorkspace(true);
});
document.getElementById("srv-toggle-mobile-nav-btn")?.addEventListener("click", () => {
  srvState.mobileNavOpen = !srvState.mobileNavOpen;
  renderServersWorkspace(true);
});

document.getElementById("srv-cancel-fork")?.addEventListener("click", () => { srvState.forkSource = null; document.getElementById("srv-fork-banner").hidden = true; });
document.getElementById("srv-img-input")?.addEventListener("change", (e) => { handlePastedOrPickedImage(e.target.files[0]); e.target.value = ""; });
document.getElementById("srv-clear-img-btn")?.addEventListener("click", () => { srvState.pendingImageSrc = ""; document.getElementById("srv-paste-preview").hidden = true; });

const srvMsgEl = document.getElementById("srv-msg-input");
srvMsgEl?.addEventListener("input", autoGrowComposer);
srvMsgEl?.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    document.getElementById("srv-composer")?.requestSubmit();
  }
});
srvMsgEl?.addEventListener("paste", (e) => {
  for (const it of (e.clipboardData?.items || [])) {
    if (it.type.startsWith("image/")) handlePastedOrPickedImage(it.getAsFile());
  }
});

document.getElementById("srv-composer")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const txt = (document.getElementById("srv-msg-input")?.value || "").trim();
  if (!txt && !srvState.pendingImageSrc) return;
  const d = getServersData(), srv = d.servers.find((s) => s.id === srvState.activeServerId);
  if (!srv) return;
  if (!srv.members.includes(state.user) && srv.owner !== state.user) srv.members.push(state.user);
  d.messages.push({
    id: uid("m_"), serverId: srv.id, channelId: srvState.activeChannelId,
    author: state.user, role: getUserServerRole(srv), text: txt,
    imgSrc: srvState.pendingImageSrc, pinned: false, reactions: {},
    forkedFrom: srvState.forkSource ? srvState.forkSource.author : null,
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), replies: [],
  });
  saveServersData(d);
  if (srvMsgEl) { srvMsgEl.value = ""; srvMsgEl.style.height = "auto"; }
  srvState.pendingImageSrc = ""; srvState.forkSource = null;
  document.getElementById("srv-paste-preview").hidden = true;
  document.getElementById("srv-fork-banner").hidden = true;
  renderServersWorkspace(false);
});

document.getElementById("close-server-modal")?.addEventListener("click", () => { document.getElementById("create-server-modal").hidden = true; });
document.getElementById("create-server-form")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = document.getElementById("new-srv-name").value.trim();
  const icon = document.getElementById("new-srv-icon").value.trim() || "S";
  const guild = document.getElementById("new-srv-guild").value;
  const desc = (document.getElementById("new-srv-desc")?.value || "").trim() || `Guild server for ${getGuildName(guild)}.`;
  if (!name) return;
  const d = getServersData();
  const newSrv = {
    id: uid("srv_"), name, icon, guild, owner: state.user,
    saleType: "free", price: 0, desc, boosts: 0,
    members: [state.user], roles: { [state.user]: "Guild Owner" },
  };
  d.servers.push(newSrv);
  saveServersData(d);
  srvState.activeServerId = newSrv.id;
  srvState.activeChannelId = "campfire";
  srvState.mobileNavOpen = false;
  document.getElementById("create-server-modal").hidden = true;
  e.target.reset();
  renderServersWorkspace(false);
});

window.openSpecificGuildServer = function (srvId) {
  srvState.activeServerId = srvId;
  srvState.activeChannelId = "campfire";
  srvState.mobileNavOpen = false;
  showView("servers");
};
window.onServersViewOpen = () => renderServersWorkspace(false);
