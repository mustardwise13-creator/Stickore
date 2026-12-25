/* =========================================================
   servers.js — 10 Guilds & Guild Servers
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
  { id: "campfire",     label: "#campfire",     desc: "Chill guild chat & introductions." },
  { id: "brain-dump",   label: "#brain-dump",   desc: "Fast-paste raw ideas, snippets & screenshots (Ctrl+V)." },
  { id: "wip-critique", label: "#wip-critique", desc: "Share work-in-progress for honest maker feedback." },
  { id: "collabs",      label: "#collabs",      desc: "Find teammates across guilds." },
  { id: "drops",        label: "#drops",        desc: "Promote finished work & marketplace launches." },
  { id: "bounties",     label: "#bounties",     desc: "Post Crown bounties for tasks & award winners." },
];

const srvState = {
  activeServerId: "srv_arch",
  activeChannelId: "campfire",
  showPinned: false,
  pendingImageSrc: "",
  forkSource: null,
  openThreads: {},
};

function escSrv(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getServersData() {
  try {
    const raw = JSON.parse(storeGet(STORAGE_SERVERS_KEY));
    if (raw && Array.isArray(raw.servers) && raw.servers.length >= 10) return raw;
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
        text: "Welcome to Architects & Spatial Guild! Use HandScale in My Space to measure real objects & export 1cm grids.",
        imgSrc: "", pinned: true, forkedFrom: null, time: "10:15 AM",
        replies: [{ author: "rohan", text: "The tilted straight-line calibration made my tilted notebook super accurate!" }],
      },
      {
        id: "m_2", serverId: "srv_arch", channelId: "brain-dump", author: "rohan", role: "Builder",
        text: "Idea: Minimalist Cyber Blueprint Bag Patch — matte dark navy with crisp 1cm grid lines.",
        imgSrc: "", pinned: false, forkedFrom: null, time: "11:02 AM", replies: [],
      },
      {
        id: "m_3", serverId: "srv_game", channelId: "bounties", author: "kuro", role: "Builder",
        text: "BOUNTY (20 Crowns): Need a clean neon SVG badge for a 2D Space Dodger game! Reply in thread.",
        imgSrc: "", pinned: false, forkedFrom: null, time: "12:30 PM", replies: [],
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
  if (!rail) return; rail.innerHTML = "";
  data.servers.forEach((srv) => {
    const btn = document.createElement("button");
    btn.className = "srv-icon-btn" + (srv.id === srvState.activeServerId ? " active" : "");
    btn.title = `${srv.name} (${getGuildName(srv.guild)})`;
    btn.innerHTML = srvSvg(GUILD_ICON_MAP[srv.guild] || "shield");
    btn.addEventListener("click", () => { srvState.activeServerId = srv.id; srvState.forkSource = null; renderServersWorkspace(); });
    rail.appendChild(btn);
  });
  const addBtn = document.createElement("button");
  addBtn.className = "srv-icon-btn add-srv"; addBtn.title = "Create New Guild Server"; addBtn.textContent = "+";
  addBtn.addEventListener("click", () => {
    document.getElementById("new-srv-guild").innerHTML = window.STICKORE_PROFESSIONS.map((g) => `<option value="${escSrv(g.id)}">${escSrv(g.name)}</option>`).join("");
    document.getElementById("create-server-modal").hidden = false;
  });
  rail.appendChild(addBtn);
}

function renderServersWorkspace() {
  renderServerRail();
  const data = getServersData(), srv = data.servers.find((s) => s.id === srvState.activeServerId) || data.servers[0];
  if (!srv) return; srvState.activeServerId = srv.id;

  const isMember = srv.members.includes(state.user) || srv.owner === state.user;
  document.getElementById("srv-header-name").innerHTML = `${srvSvg(GUILD_ICON_MAP[srv.guild] || "shield")} ${escSrv(srv.name)}${srv.boosts ? ` (${Number(srv.boosts)} Boosts)` : ""}`;
  document.getElementById("srv-header-guild").textContent = getGuildName(srv.guild);
  document.getElementById("srv-role-pill").textContent = getUserServerRole(srv);

  const joinBtn = document.getElementById("srv-join-btn");
  joinBtn.textContent = srv.owner === state.user ? "Owner" : isMember ? "Joined" : "+ Join";
  joinBtn.disabled = srv.owner === state.user; joinBtn.classList.toggle("active", isMember);

  const chList = document.getElementById("srv-channels-list"); chList.innerHTML = "";
  SERVER_CHANNELS.forEach((ch) => {
    const b = document.createElement("button");
    b.className = "srv-ch-btn" + (ch.id === srvState.activeChannelId ? " active" : ""); b.textContent = ch.label;
    b.addEventListener("click", () => { srvState.activeChannelId = ch.id; renderServersWorkspace(); });
    chList.appendChild(b);
  });

  const activeCh = SERVER_CHANNELS.find((c) => c.id === srvState.activeChannelId) || SERVER_CHANNELS[0];
  document.getElementById("srv-active-channel").textContent = activeCh.label;
  document.getElementById("srv-channel-desc").textContent = activeCh.desc;
  document.getElementById("srv-msg-input").placeholder = `Message ${activeCh.label} (or Ctrl+V paste image)...`;

  const msgs = data.messages.filter((m) => m.serverId === srv.id && m.channelId === activeCh.id), pinned = msgs.filter((m) => m.pinned);
  document.getElementById("srv-pin-count").textContent = pinned.length;
  const pinBar = document.getElementById("srv-pinned-bar");
  pinBar.hidden = !srvState.showPinned || !pinned.length;
  pinBar.innerHTML = pinned.map((p) => `<div><strong>${srvSvg("pin")} @${escSrv(p.author)}:</strong> ${escSrv(p.text)}</div>`).join("");

  const feed = document.getElementById("srv-messages-feed"); feed.innerHTML = "";
  if (!msgs.length) feed.innerHTML = `<div class="muted small">No messages in ${escSrv(activeCh.label)} yet.</div>`;

  msgs.forEach((m) => {
    const card = document.createElement("div"); card.className = "srv-msg-card";
    const forkHtml = m.forkedFrom ? `<div class="srv-fork-tag">${srvSvg("layers")} Remixed from @${escSrv(m.forkedFrom)}</div>` : "";
    const safeImg = typeof window.safeImgUrl === "function" ? window.safeImgUrl(m.imgSrc) : "";
    const imgHtml = safeImg ? `<img class="srv-msg-img" src="${escSrv(safeImg)}" alt="Post image"/>` : "";
    card.innerHTML = `
      <div class="srv-msg-head"><div><strong>@${escSrv(m.author)}</strong> <span class="official-badge">${escSrv(m.role || "Builder")}</span> <span class="muted small">${escSrv(m.time)}</span></div><div class="srv-msg-actions"></div></div>
      ${forkHtml}<div style="white-space:pre-wrap;font-size:0.88rem;line-height:1.45;">${escSrv(m.text)}</div>${imgHtml}`;

    const acts = card.querySelector(".srv-msg-actions");
    const pinBtn = document.createElement("button"); pinBtn.className = "btn btn-mini" + (m.pinned ? " active" : "");
    pinBtn.innerHTML = `${srvSvg("pin")} ${m.pinned ? "Pinned" : "Pin"}`;
    pinBtn.addEventListener("click", () => { const d = getServersData(), t = d.messages.find((x) => x.id === m.id); if (t) { t.pinned = !t.pinned; saveServersData(d); renderServersWorkspace(); } });

    const thBtn = document.createElement("button"); thBtn.className = "btn btn-mini";
    thBtn.innerHTML = `${srvSvg("chat")} Thread (${m.replies.length})`;
    thBtn.addEventListener("click", () => { srvState.openThreads[m.id] = !srvState.openThreads[m.id]; renderServersWorkspace(); });

    const forkBtn = document.createElement("button"); forkBtn.className = "btn btn-mini";
    forkBtn.innerHTML = `${srvSvg("layers")} Remix`;
    forkBtn.addEventListener("click", () => {
      srvState.forkSource = { id: m.id, author: m.author, text: m.text };
      document.getElementById("srv-fork-banner").hidden = false; document.getElementById("srv-fork-text").textContent = `Remixing @${m.author}'s idea`;
      const inp = document.getElementById("srv-msg-input"); inp.value = m.text; inp.focus();
    });

    const promoBtn = document.createElement("button"); promoBtn.className = "btn btn-mini-accent";
    promoBtn.innerHTML = `${srvSvg("rocket")} Promote`;
    promoBtn.addEventListener("click", () => { if (typeof window.promoteIdeaToMarketplace === "function") window.promoteIdeaToMarketplace({ title: m.text.slice(0, 42), desc: m.text, guild: srv.guild, imgSrc: safeImg }); });

    acts.append(pinBtn, thBtn, forkBtn, promoBtn);

    if (srvState.openThreads[m.id]) {
      const tBox = document.createElement("div"); tBox.className = "srv-thread-box";
      m.replies.forEach((r) => {
        const line = document.createElement("div"); line.className = "comment-line";
        line.innerHTML = `<strong>@${escSrv(r.author)}:</strong> ${escSrv(r.text)}`;
        if (activeCh.id === "bounties" && m.author === state.user && r.author !== state.user) {
          const awBtn = document.createElement("button"); awBtn.className = "btn btn-mini-accent"; awBtn.style.marginLeft = "8px";
          awBtn.innerHTML = `${srvSvg("star")} Award 20`;
          awBtn.addEventListener("click", () => { if (confirm(`Award 20 Crowns bounty to @${r.author}?`)) purchaseWithStickers({ price: 20, sellerUsername: r.author, itemId: null, label: `Bounty Award`, cat: "others" }); });
          line.appendChild(awBtn);
        }
        tBox.appendChild(line);
      });
      const tForm = document.createElement("form"); tForm.className = "btn-row"; tForm.style.flexDirection = "row";
      const tInp = document.createElement("input"); tInp.type = "text"; tInp.placeholder = "Reply in thread..."; tInp.style.padding = "6px 8px"; tInp.style.fontSize = "0.78rem";
      const tSend = document.createElement("button"); tSend.type = "submit"; tSend.className = "btn btn-mini active"; tSend.textContent = "Reply"; tSend.style.flex = "0";
      tForm.append(tInp, tSend);
      tForm.addEventListener("submit", (ev) => {
        ev.preventDefault(); const txt = tInp.value.trim(); if (!txt) return;
        const d = getServersData(), target = d.messages.find((x) => x.id === m.id);
        if (target) { target.replies.push({ author: state.user, text: txt }); saveServersData(d); renderServersWorkspace(); }
      });
      tBox.appendChild(tForm); card.appendChild(tBox);
    }
    feed.appendChild(card);
  });
  feed.scrollTop = feed.scrollHeight;
}

document.getElementById("srv-join-btn")?.addEventListener("click", () => {
  const d = getServersData(), srv = d.servers.find((s) => s.id === srvState.activeServerId); if (!srv || srv.owner === state.user) return;
  if (srv.members.includes(state.user)) srv.members = srv.members.filter((u) => u !== state.user); else srv.members.push(state.user);
  saveServersData(d); renderServersWorkspace();
});
document.getElementById("srv-boost-btn")?.addEventListener("click", () => {
  const d = getServersData(), srv = d.servers.find((s) => s.id === srvState.activeServerId); if (!srv) return;
  if (!confirm(`Boost "${srv.name}" for 30 Crowns?`)) return;
  if (!purchaseWithStickers({ price: 30, sellerUsername: null, itemId: null, label: `Server Boost: ${srv.name}`, isOfficial: true })) return;
  srv.boosts = (srv.boosts || 0) + 1; if (!srv.roles) srv.roles = {}; srv.roles[state.user] = "VIP Booster";
  saveServersData(d); renderServersWorkspace();
});
document.getElementById("srv-toggle-pins-btn")?.addEventListener("click", () => { srvState.showPinned = !srvState.showPinned; renderServersWorkspace(); });
document.getElementById("srv-cancel-fork")?.addEventListener("click", () => { srvState.forkSource = null; document.getElementById("srv-fork-banner").hidden = true; });
document.getElementById("srv-img-input")?.addEventListener("change", (e) => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader(); r.onload = (ev) => {
    const safe = typeof window.safeImgUrl === "function" ? window.safeImgUrl(ev.target.result) : "";
    if (!safe) { alert("Unsupported image format."); return; }
    srvState.pendingImageSrc = safe; document.getElementById("srv-paste-img").src = safe; document.getElementById("srv-paste-preview").hidden = false;
  }; r.readAsDataURL(f);
});
document.getElementById("srv-clear-img-btn")?.addEventListener("click", () => { srvState.pendingImageSrc = ""; document.getElementById("srv-paste-preview").hidden = true; });
document.getElementById("srv-msg-input")?.addEventListener("paste", (e) => {
  for (const it of (e.clipboardData?.items || [])) {
    if (it.type.startsWith("image/")) {
      const r = new FileReader(); r.onload = (ev) => {
        const safe = typeof window.safeImgUrl === "function" ? window.safeImgUrl(ev.target.result) : "";
        if (!safe) return;
        srvState.pendingImageSrc = safe; document.getElementById("srv-paste-img").src = safe; document.getElementById("srv-paste-preview").hidden = false;
      }; r.readAsDataURL(it.getAsFile());
    }
  }
});
document.getElementById("srv-composer")?.addEventListener("submit", (e) => {
  e.preventDefault(); const txt = document.getElementById("srv-msg-input").value.trim(); if (!txt && !srvState.pendingImageSrc) return;
  const d = getServersData(), srv = d.servers.find((s) => s.id === srvState.activeServerId); if (!srv) return;
  if (!srv.members.includes(state.user) && srv.owner !== state.user) srv.members.push(state.user);
  d.messages.push({ id: uid("m_"), serverId: srv.id, channelId: srvState.activeChannelId, author: state.user, role: getUserServerRole(srv), text: txt, imgSrc: srvState.pendingImageSrc, pinned: false, forkedFrom: srvState.forkSource ? srvState.forkSource.author : null, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), replies: [] });
  saveServersData(d); document.getElementById("srv-msg-input").value = ""; srvState.pendingImageSrc = ""; srvState.forkSource = null;
  document.getElementById("srv-paste-preview").hidden = true; document.getElementById("srv-fork-banner").hidden = true; renderServersWorkspace();
});
document.getElementById("close-server-modal")?.addEventListener("click", () => { document.getElementById("create-server-modal").hidden = true; });
document.getElementById("create-server-form")?.addEventListener("submit", (e) => {
  e.preventDefault(); const name = document.getElementById("new-srv-name").value.trim(), icon = document.getElementById("new-srv-icon").value.trim() || "S", guild = document.getElementById("new-srv-guild").value; if (!name) return;
  const d = getServersData(), newSrv = { id: uid("srv_"), name, icon, guild, owner: state.user, saleType: "free", price: 0, desc: `Guild server for ${getGuildName(guild)}.`, boosts: 0, members: [state.user], roles: { [state.user]: "Guild Owner" } };
  d.servers.push(newSrv); saveServersData(d); srvState.activeServerId = newSrv.id; srvState.activeChannelId = "campfire";
  document.getElementById("create-server-modal").hidden = true; e.target.reset(); renderServersWorkspace();
});

window.openSpecificGuildServer = function (srvId) {
  srvState.activeServerId = srvId;
  srvState.activeChannelId = "campfire";
  showView("servers");
};
window.onServersViewOpen = renderServersWorkspace;
