/* =========================================================
   circles.js — Private Friends, Family & School Circles
   (Shared Group Membership Pass • Sandboxed Code Sharing)
   ========================================================= */

(function () {
  const STORAGE_CIRCLES_KEY = "stickore_circles_local_v1";
  const SWAP_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

  const TIER_SEATS = {
    solo:  { seats: 1,  label: "Solo (1)" },
    squad: { seats: 5,  label: "Squad (5)" },
    club:  { seats: 10, label: "Club (10)" },
    class: { seats: 30, label: "Class / School (30)" },
  };

  let activeCircleId = null;

  function escCir(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function randomCode(len = 8) {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let out = "";
    if (window.crypto?.getRandomValues) {
      const arr = new Uint8Array(len);
      crypto.getRandomValues(arr);
      for (let i = 0; i < len; i++) out += chars[arr[i] % chars.length];
      return out;
    }
    for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }

  function isCloudReady() {
    return typeof window.isLocalhost === "function" && !window.isLocalhost() && Boolean(state.sessionToken);
  }

  function getLocalCircles() {
    try {
      const raw = JSON.parse(storeGet(STORAGE_CIRCLES_KEY));
      return Array.isArray(raw) ? raw : [];
    } catch { return []; }
  }

  function saveLocalCircles(list) {
    storeSet(STORAGE_CIRCLES_KEY, JSON.stringify(list));
  }

  function getMyCircles() {
    if (isCloudReady()) {
      const p = getPlatformData();
      return Array.isArray(p.myCircles) ? p.myCircles : [];
    }
    const all = getLocalCircles();
    return all
      .filter((c) => (c.members || []).some((m) => m.username === state.user))
      .map((c) => ({ ...c, isOwner: c.ownerName === state.user }));
  }

  function upsertCachedCircle(circle) {
    const p = getPlatformData();
    if (!Array.isArray(p.myCircles)) p.myCircles = [];
    const idx = p.myCircles.findIndex((x) => x.id === circle.id);
    if (idx >= 0) p.myCircles[idx] = circle;
    else p.myCircles.unshift(circle);
    savePlatformData(p);
    if (!isCloudReady()) {
      const local = getLocalCircles();
      const lIdx = local.findIndex((x) => x.id === circle.id);
      if (lIdx >= 0) local[lIdx] = circle; else local.unshift(circle);
      saveLocalCircles(local);
    }
  }

  function removeCachedCircle(circleId) {
    const p = getPlatformData();
    p.myCircles = (p.myCircles || []).filter((x) => x.id !== circleId);
    savePlatformData(p);
    if (!isCloudReady()) {
      const local = getLocalCircles();
      const target = local.find((x) => x.id === circleId);
      if (target) {
        target.members = (target.members || []).filter((m) => m.username !== state.user);
        saveLocalCircles(local);
      }
    }
  }

  async function callCircleAction(action, payload) {
    if (!isCloudReady()) return { ok: false, offline: true };
    const res = await fetch("/api/store?scope=community", {
      method: "POST",
      headers: window.authHeaders(false),
      body: JSON.stringify({ action, payload }),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok && data.ok, status: res.status, data };
  }

  function kindLabel(k) {
    return k === "family" ? "Family" : k === "school" ? "School / Club" : "Friends";
  }

  function renderCirclesWorkspace() {
    const listEl = document.getElementById("my-circles-list");
    const emptyEl = document.getElementById("circle-empty-msg");
    const activeWrap = document.getElementById("circle-active-wrap");
    if (!listEl || !emptyEl || !activeWrap) return;

    const circles = getMyCircles();
    listEl.innerHTML = "";

    if (!circles.length) {
      listEl.innerHTML = `<div class="muted small">No circles yet. Create one or join with an invite code.</div>`;
      activeCircleId = null;
      emptyEl.hidden = false;
      activeWrap.hidden = true;
      return;
    }

    if (!activeCircleId || !circles.some((c) => c.id === activeCircleId)) {
      activeCircleId = circles[0].id;
    }

    circles.forEach((c) => {
      const card = document.createElement("div");
      card.className = "circle-card" + (c.id === activeCircleId ? " active" : "");
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <strong>${escCir(c.name)}</strong>
          <span class="official-badge">${escCir(kindLabel(c.kind))}</span>
        </div>
        <small class="muted">${(c.members || []).length}/${Number(c.maxSeats) || 1} seats · ${escCir(c.tierLabel || c.tierId)}</small>
      `;
      card.addEventListener("click", () => { activeCircleId = c.id; renderCirclesWorkspace(); });
      listEl.appendChild(card);
    });

    const cur = circles.find((c) => c.id === activeCircleId);
    if (!cur) return;

    emptyEl.hidden = true;
    activeWrap.hidden = false;

    document.getElementById("cir-active-name").textContent = cur.name;
    document.getElementById("cir-active-meta").textContent = `${kindLabel(cur.kind)} · ${(cur.members || []).length}/${Number(cur.maxSeats) || 1} seats · Shared ${cur.tierLabel || cur.tierId} Pass`;

    const codeEl = document.getElementById("cir-invite-code");
    const copyBtn = document.getElementById("cir-copy-code-btn");
    const leaveBtn = document.getElementById("cir-leave-btn");

    if (cur.isOwner && cur.inviteCode) {
      codeEl.textContent = cur.inviteCode;
      codeEl.hidden = false;
      copyBtn.hidden = false;
      leaveBtn.hidden = true;
    } else {
      codeEl.hidden = true;
      copyBtn.hidden = true;
      leaveBtn.hidden = false;
    }

    // Chat Feed
    const feed = document.getElementById("cir-chat-feed");
    const msgs = cur.messages || [];
    feed.innerHTML = msgs.length
      ? msgs.map((m) => `<div class="chat-msg ${m.author === state.user ? "user" : "bot"}"><div style="font-size:0.7rem;opacity:0.72;margin-bottom:2px;">@${escCir(m.author)} · ${escCir(m.time || "")}</div><div style="white-space:pre-wrap;word-break:break-word;">${escCir(m.text)}</div></div>`).join("")
      : `<div class="muted small">Say hello to your circle!</div>`;
    feed.scrollTop = feed.scrollHeight;

    // Shared Sandboxed Code Projects
    const projList = document.getElementById("cir-projects-list");
    projList.innerHTML = "";
    const projs = cur.sharedProjects || [];
    if (!projs.length) {
      projList.innerHTML = `<div class="muted small">No shared projects yet. Paste HTML/CSS/JS above to share safely with your circle.</div>`;
    } else {
      projs.forEach((pr) => {
        const row = document.createElement("div");
        row.className = "hub-card";
        row.style.padding = "10px";
        row.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <strong>${escCir(pr.title)}</strong>
            <small class="muted">@${escCir(pr.author)}</small>
          </div>
          ${pr.note ? `<small class="muted">${escCir(pr.note)}</small>` : ""}
        `;
        const bRow = document.createElement("div");
        bRow.className = "btn-row";
        const runBtn = document.createElement("button");
        runBtn.type = "button"; runBtn.className = "btn btn-primary btn-mini"; runBtn.textContent = "Run";
        runBtn.addEventListener("click", () => {
          document.getElementById("preview-app-title").textContent = `${pr.title} (by @${pr.author})`;
          document.getElementById("preview-app-frame").srcdoc = pr.htmlCode || "";
          document.getElementById("app-preview-modal").hidden = false;
        });
        const remixBtn = document.createElement("button");
        remixBtn.type = "button"; remixBtn.className = "btn btn-secondary btn-mini"; remixBtn.textContent = "Remix";
        remixBtn.addEventListener("click", () => {
          document.getElementById("cir-proj-title").value = `${pr.title} (Remix)`;
          document.getElementById("cir-proj-code").value = pr.htmlCode || "";
          document.getElementById("cir-proj-code").focus();
        });
        bRow.append(runBtn, remixBtn);
        row.appendChild(bRow);
        projList.appendChild(row);
      });
    }

    // Members Roster (no emails or phone numbers ever displayed)
    const memList = document.getElementById("cir-members-list");
    memList.innerHTML = "";
    (cur.members || []).forEach((m) => {
      const card = document.createElement("div");
      card.className = "hub-card";
      card.style.padding = "10px 12px";
      card.innerHTML = `
        <div class="hub-card-top">
          <strong>@${escCir(m.username)}</strong>
          <span class="official-badge">${escCir(m.role || "member")}</span>
        </div>
        <small class="muted">Joined ${escCir(m.joinedAt || "today")}</small>
      `;
      if (cur.isOwner && m.username !== state.user) {
        const btns = document.createElement("div");
        btns.className = "btn-row";
        const kick = document.createElement("button");
        kick.type = "button"; kick.className = "btn btn-mini"; kick.textContent = "Remove";
        kick.addEventListener("click", () => handleKickMember(cur, m.username, false));
        const blk = document.createElement("button");
        blk.type = "button"; blk.className = "btn btn-mini btn-danger-mini"; blk.textContent = "Block";
        blk.addEventListener("click", () => handleKickMember(cur, m.username, true));
        btns.append(kick, blk);
        card.appendChild(btns);
      }
      memList.appendChild(card);
    });
  }

  async function handleKickMember(circle, targetUsername, block) {
    const label = block ? `block and remove @${targetUsername}` : `remove @${targetUsername} (uses 7-day seat swap cooldown)`;
    if (!confirm(`Are you sure you want to ${label}?`)) return;
    if (isCloudReady()) {
      const res = await callCircleAction("kickCircleMember", { circleId: circle.id, username: targetUsername, block });
      if (!res.ok) { alert(res.data?.error || "Could not remove member."); return; }
      if (res.data.circle) upsertCachedCircle(res.data.circle);
      renderCirclesWorkspace();
      return;
    }
    const local = getLocalCircles(), target = local.find((x) => x.id === circle.id);
    if (!target) return;
    if (!block) {
      const last = target.lastSwapAt || 0;
      if (last && Date.now() - last < SWAP_COOLDOWN_MS) {
        alert("Seat swap cooldown active (1 swap per 7 days unless blocking).");
        return;
      }
      target.lastSwapAt = Date.now();
    }
    target.members = (target.members || []).filter((m) => m.username !== targetUsername);
    saveLocalCircles(local);
    upsertCachedCircle({ ...target, isOwner: true });
    renderCirclesWorkspace();
  }

  document.getElementById("create-circle-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("new-circle-name").value.trim();
    const kind = document.getElementById("new-circle-kind").value;
    const tierId = document.getElementById("new-circle-tier").value;
    if (!name) return;

    if (isCloudReady()) {
      const res = await callCircleAction("createCircle", { name, kind, tierId });
      if (!res.ok) { alert(res.data?.error || "Could not create circle."); return; }
      upsertCachedCircle(res.data.circle);
      activeCircleId = res.data.circle.id;
    } else {
      const t = TIER_SEATS[tierId] || TIER_SEATS.squad;
      const circle = {
        id: "cir_" + Date.now(), name, kind, tierId, tierLabel: t.label, maxSeats: t.seats,
        inviteCode: randomCode(8), ownerName: state.user, isOwner: true,
        createdAt: new Date().toLocaleDateString(),
        members: [{ username: state.user, role: "owner", joinedAt: new Date().toLocaleDateString() }],
        messages: [], sharedProjects: [], lastSwapAt: 0,
      };
      upsertCachedCircle(circle);
      activeCircleId = circle.id;
    }

    state.serverHasMembership = true;
    if (typeof window.syncCreditsUI === "function") window.syncCreditsUI();
    e.target.reset();
    renderCirclesWorkspace();
    alert("Circle created! Share your Invite Code privately with friends, family, or classmates to share the pass.");
  });

  document.getElementById("join-circle-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = document.getElementById("join-circle-code").value.trim().toUpperCase();
    if (!code) return;

    if (isCloudReady()) {
      const res = await callCircleAction("joinCircle", { inviteCode: code });
      if (!res.ok) { alert(res.data?.error || "Invalid invite code."); return; }
      upsertCachedCircle(res.data.circle);
      activeCircleId = res.data.circle.id;
    } else {
      const local = getLocalCircles();
      const target = local.find((x) => x.inviteCode === code);
      if (!target) { alert("Invite code not found locally."); return; }
      if (!(target.members || []).some((m) => m.username === state.user)) {
        if ((target.members || []).length >= target.maxSeats) { alert("This circle is full."); return; }
        target.members.push({ username: state.user, role: "member", joinedAt: new Date().toLocaleDateString() });
        saveLocalCircles(local);
      }
      upsertCachedCircle({ ...target, isOwner: target.ownerName === state.user });
      activeCircleId = target.id;
    }

    state.serverHasMembership = true;
    if (typeof window.syncCreditsUI === "function") window.syncCreditsUI();
    e.target.reset();
    renderCirclesWorkspace();
  });

  document.getElementById("cir-copy-code-btn")?.addEventListener("click", () => {
    const code = document.getElementById("cir-invite-code")?.textContent || "";
    if (!code) return;
    navigator.clipboard?.writeText(code).then(() => alert(`Copied invite code: ${code}`)).catch(() => prompt("Copy invite code:", code));
  });

  document.getElementById("cir-leave-btn")?.addEventListener("click", async () => {
    if (!activeCircleId || !confirm("Leave this circle? You will lose access to its shared pass.")) return;
    if (isCloudReady()) {
      const res = await callCircleAction("leaveCircle", { circleId: activeCircleId });
      if (!res.ok) { alert(res.data?.error || "Could not leave circle."); return; }
    }
    removeCachedCircle(activeCircleId);
    activeCircleId = null;
    if (typeof window.syncCreditsUI === "function") window.syncCreditsUI();
    renderCirclesWorkspace();
  });

  document.getElementById("cir-report-btn")?.addEventListener("click", async () => {
    const reason = prompt("Report a safety or conduct issue to the stickore Owner:");
    if (!reason || !activeCircleId) return;
    if (isCloudReady()) await callCircleAction("reportCircleItem", { circleId: activeCircleId, reason });
    alert("Report submitted to the Owner audit log.");
  });

  document.getElementById("cir-chat-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const inp = document.getElementById("cir-chat-input"), text = inp.value.trim();
    if (!text || !activeCircleId) return;
    if (isCloudReady()) {
      const res = await callCircleAction("postCircleMessage", { circleId: activeCircleId, text });
      if (!res.ok) { alert(res.data?.error || "Could not send message."); return; }
      upsertCachedCircle(res.data.circle);
    } else {
      const cur = getMyCircles().find((x) => x.id === activeCircleId); if (!cur) return;
      cur.messages.push({ id: "cm_" + Date.now(), author: state.user, text, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
      upsertCachedCircle(cur);
    }
    inp.value = "";
    renderCirclesWorkspace();
  });

  document.getElementById("cir-share-proj-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("cir-proj-title").value.trim();
    const note = document.getElementById("cir-proj-note").value.trim();
    const htmlCode = document.getElementById("cir-proj-code").value;
    if (!title || !htmlCode || !activeCircleId) return;
    if (isCloudReady()) {
      const res = await callCircleAction("shareCircleProject", { circleId: activeCircleId, title, note, htmlCode });
      if (!res.ok) { alert(res.data?.error || "Could not share project."); return; }
      upsertCachedCircle(res.data.circle);
    } else {
      const cur = getMyCircles().find((x) => x.id === activeCircleId); if (!cur) return;
      cur.sharedProjects.unshift({ id: "cp_" + Date.now(), title, author: state.user, note, htmlCode, updatedAt: new Date().toLocaleDateString() });
      upsertCachedCircle(cur);
    }
    e.target.reset();
    renderCirclesWorkspace();
  });

  window.onCirclesViewOpen = async function () {
    if (isCloudReady() && typeof window.syncFromCloud === "function") await window.syncFromCloud();
    renderCirclesWorkspace();
  };
})();
