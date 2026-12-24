/* =========================================================
   spaces.js — Isolated Per-Guild Codespace, Writer & Whiteboard
   ========================================================= */

(function () {
  const STORAGE_SPACES_KEY = "stickore_guild_spaces_v1";

  function spSvg(name) {
    if (typeof window.uiIcon === "function") return window.uiIcon(name);
    return `<svg class="ui-ico" aria-hidden="true"><use href="#ico-${name}"></use></svg>`;
  }

  const GUILD_META = {
    game: {
      icon: "play", name: "Game Devs & Interactive", accent: "#a855f7",
      sub: "Playable Canvas engines, game design docs & pixel sprite boards.",
      defaultGrid: "pixel",
      docTitle: "Game Design Document (GDD)",
      docTemplate: `# Game Design Document\n\n## Core Loop\n- Move, dodge, collect Crowns\n- Escalating wave speed\n\n## Controls\n- Arrow Keys / WASD / Touch\n\n## Art & Audio Notes\n- Pixel sprite sheet drawn on the Guild Canvas`,
      files: {
        "index.html": `<!DOCTYPE html>\n<html>\n<head><link rel="stylesheet" href="style.css"></head>\n<body>\n  <div class="hud">Score: <span id="sc">0</span></div>\n  <canvas id="g" width="420" height="260"></canvas>\n  <script src="app.js"></script>\n</body>\n</html>`,
        "style.css": `body { margin:0; background:#090612; color:#fff; font-family:sans-serif; display:flex; flex-direction:column; align-items:center; justify-content:center; height:100vh; }\n.hud { margin-bottom:8px; font-weight:700; color:#c084fc; }\ncanvas { border:2px solid #7e22ce; border-radius:12px; background:#120b24; }`,
        "app.js": `const c = document.getElementById("g"), ctx = c.getContext("2d"), sc = document.getElementById("sc");\nlet x = 210, y = 130, tx = 90, ty = 80, score = 0;\nc.addEventListener("mousemove", e => { const r = c.getBoundingClientRect(); x = e.clientX - r.left; y = e.clientY - r.top; });\nfunction loop() {\n  ctx.clearRect(0, 0, c.width, c.height);\n  ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.arc(tx, ty, 10, 0, Math.PI*2); ctx.fill();\n  ctx.fillStyle = "#a855f7"; ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI*2); ctx.fill();\n  if (Math.hypot(x-tx, y-ty) < 24) { score++; sc.textContent = score; tx = 20 + Math.random()*380; ty = 20 + Math.random()*220; console.log("Scored!", score); }\n  requestAnimationFrame(loop);\n}\nloop();`,
      },
    },
    arch: {
      icon: "ruler", name: "Architects & Spatial", accent: "#38bdf8",
      sub: "Spatial blueprint viewers, CAD specs & 1cm scale drafting grids.",
      defaultGrid: "blueprint",
      docTitle: "Spatial & Floorplan Specification",
      docTemplate: `# Spatial Specification\n\n## Dimensions & Scale\n- Scale: 1 sq = 10 cm\n- Total Footprint: 4.2m × 3.0m\n\n## Materials\n- Matte anodized aluminum\n- Acoustic oak slat paneling`,
      files: {
        "index.html": `<!DOCTYPE html>\n<html>\n<head><link rel="stylesheet" href="style.css"></head>\n<body>\n  <h3>Spatial Studio Grid</h3>\n  <svg viewBox="0 0 320 200" width="320" height="200">\n    <rect x="20" y="20" width="280" height="160" fill="none" stroke="#38bdf8" stroke-width="3"/>\n    <line x1="160" y1="20" x2="160" y2="120" stroke="#38bdf8" stroke-dasharray="5 4"/>\n    <text x="80" y="105" fill="#bae6fd" font-size="12">Studio Zone A</text>\n    <text x="195" y="105" fill="#bae6fd" font-size="12">Lounge Zone B</text>\n  </svg>\n  <script src="app.js"></script>\n</body>\n</html>`,
        "style.css": `body { margin:0; background:#07192b; color:#e0f2fe; font-family:system-ui; display:flex; flex-direction:column; align-items:center; justify-content:center; height:100vh; }`,
        "app.js": `console.log("Architect blueprint loaded: 2 zones active.");`,
      },
    },
    ai: {
      icon: "bot", name: "AI Bot & Agent Builders", accent: "#22d3ee",
      sub: "Prompt sandboxes, rule-agent testers & agent flow whiteboards.",
      defaultGrid: "dot",
      docTitle: "System Prompt & Agent Architecture",
      docTemplate: `# Agent Specification\n\n## System Role\nYou are a concise, accurate tutor.\n\n## Guardrails\n- Never fabricate citations\n- Keep answers under 4 bullet points`,
      files: {
        "index.html": `<!DOCTYPE html>\n<html>\n<head><link rel="stylesheet" href="style.css"></head>\n<body>\n  <div class="box">\n    <h3>Mini Agent Tester</h3>\n    <input id="q" placeholder="Type 'hello', 'help', or 'crowns'..."/>\n    <button onclick="ask()">Run Agent</button>\n    <p id="out">Agent ready.</p>\n  </div>\n  <script src="app.js"></script>\n</body>\n</html>`,
        "style.css": `body { margin:0; background:#081018; color:#ecfeff; font-family:sans-serif; display:flex; align-items:center; justify-content:center; height:100vh; }\n.box { width:300px; background:#0f172a; border:1px solid #22d3ee; padding:16px; border-radius:14px; display:flex; flex-direction:column; gap:8px; }\ninput,button { padding:8px; border-radius:8px; border:none; }\nbutton { background:#06b6d4; color:#042f2e; font-weight:700; cursor:pointer; }`,
        "app.js": `const rules = { hello: "Hi builder! Ready to test prompts.", help: "Try keywords: hello, crowns, build.", crowns: "70% goes to creators, 30% platform tax!" };\nfunction ask(){ const v = document.getElementById("q").value.toLowerCase(); const hit = Object.keys(rules).find(k => v.includes(k)); const ans = hit ? rules[hit] : "No rule matched yet."; document.getElementById("out").textContent = ans; console.log("Agent reply:", ans); }`,
      },
    },
    art: {
      icon: "palette", name: "2D/3D, Stickers & Merch", accent: "#f472b6",
      sub: "Vector SVG sticker code, merch briefs & freehand sticker canvas.",
      defaultGrid: "pixel",
      docTitle: "Sticker Drop & Merch Brief",
      docTemplate: `# Sticker Pack Concept\n\n## Theme\nRetro Holographic Badges\n\n## Dimensions\n- Die-cut border: 3mm white edge\n- Export: 1cm gridded PNG`,
      files: {
        "index.html": `<!DOCTYPE html>\n<html>\n<head><link rel="stylesheet" href="style.css"></head>\n<body>\n  <svg width="180" height="180" viewBox="0 0 180 180">\n    <circle cx="90" cy="90" r="76" fill="#ec4899" stroke="#fff" stroke-width="8"/>\n    <text x="90" y="98" font-size="18" font-weight="bold" fill="#fff" text-anchor="middle">STICKORE</text>\n    <text x="90" y="132" font-size="12" font-weight="bold" fill="#fff" text-anchor="middle">ORIGINAL ART</text>\n  </svg>\n  <script src="app.js"></script>\n</body>\n</html>`,
        "style.css": `body { margin:0; background:#140914; display:flex; align-items:center; justify-content:center; height:100vh; }`,
        "app.js": `console.log("SVG Sticker Preview rendered.");`,
      },
    },
    writers: {
      icon: "pen", name: "Writers & Educators", accent: "#34d399",
      sub: "Interactive zines, long-form Markdown articles & mind-map boards.",
      defaultGrid: "light",
      docTitle: "Feature Article Draft",
      docTemplate: `# Feature Headline\n\n*By Student Press*\n\n## Lead Paragraph\nHook your reader in two crisp sentences.\n\n## Key Takeaways\n1. Insight one\n2. Insight two`,
      files: {
        "index.html": `<!DOCTYPE html>\n<html>\n<head><link rel="stylesheet" href="style.css"></head>\n<body>\n  <article>\n    <small>INTERACTIVE ZINE</small>\n    <h1>The Future of Student Makers</h1>\n    <p>Edit this HTML or switch to the <b>Write</b> tab for full Markdown drafting.</p>\n  </article>\n  <script src="app.js"></script>\n</body>\n</html>`,
        "style.css": `body { margin:0; padding:24px; background:#fafaf9; color:#18181b; font-family:Georgia,serif; }\narticle { max-width:460px; margin:auto; border-top:4px solid #10b981; padding-top:12px; }\nsmall { color:#059669; font-family:sans-serif; font-weight:700; letter-spacing:1px; }`,
        "app.js": `console.log("Zine preview ready.");`,
      },
    },
    web: {
      icon: "code", name: "Web, App & Tool Makers", accent: "#0a84ff",
      sub: "Full HTML/CSS/JS workspace, PRD docs & UI wireframe whiteboard.",
      defaultGrid: "dot",
      docTitle: "App Architecture & PRD",
      docTemplate: `# Web App PRD\n\n## Problem\nDescribe what tool you are building.\n\n## MVP Checklist\n- [ ] Clean responsive layout\n- [ ] Zero console errors\n- [ ] LocalStorage persistence`,
      files: {
        "index.html": `<!DOCTYPE html>\n<html>\n<head><link rel="stylesheet" href="style.css"></head>\n<body>\n  <div class="card">\n    <h2>Guild Web Space</h2>\n    <p id="msg">Click the button to test live JS.</p>\n    <button id="btn">Click +1</button>\n  </div>\n  <script src="app.js"></script>\n</body>\n</html>`,
        "style.css": `body { margin:0; background:#0b0f19; color:#f8fafc; font-family:system-ui; display:flex; align-items:center; justify-content:center; height:100vh; }\n.card { background:#111827; border:1px solid #3b82f6; padding:22px; border-radius:16px; text-align:center; }\nbutton { background:#0a84ff; color:#fff; border:none; padding:10px 18px; border-radius:10px; font-weight:700; cursor:pointer; }`,
        "app.js": `let n = 0;\ndocument.getElementById("btn").addEventListener("click", () => {\n  n++;\n  document.getElementById("msg").textContent = "Clicks: " + n;\n  console.log("Button clicked:", n);\n});`,
      },
    },
    audio: {
      icon: "zap", name: "Audio, Music & Voice", accent: "#f59e0b",
      sub: "Live WebAudio synth pads, lyric sheets & beat arrangement sketches.",
      defaultGrid: "dot",
      docTitle: "Lyrics & Track Arrangement",
      docTemplate: `# Track Sheet\n\n- **BPM:** 110\n- **Key:** C Minor\n\n## Verse 1\nWrite your lyrics or voiceover script here...`,
      files: {
        "index.html": `<!DOCTYPE html>\n<html>\n<head><link rel="stylesheet" href="style.css"></head>\n<body>\n  <div>\n    <h3>Mini WebAudio Pad</h3>\n    <button onclick="tone(261.6)">C4</button>\n    <button onclick="tone(329.6)">E4</button>\n    <button onclick="tone(392.0)">G4</button>\n    <button onclick="tone(523.2)">C5</button>\n  </div>\n  <script src="app.js"></script>\n</body>\n</html>`,
        "style.css": `body { margin:0; background:#141008; color:#fef3c7; font-family:sans-serif; display:flex; align-items:center; justify-content:center; height:100vh; text-align:center; }\nbutton { margin:6px; padding:16px 20px; border:none; border-radius:12px; background:#f59e0b; color:#1c1917; font-weight:800; cursor:pointer; }`,
        "app.js": `const ac = new (window.AudioContext || window.webkitAudioContext)();\nfunction tone(freq){\n  const o = ac.createOscillator(), g = ac.createGain();\n  o.type = "triangle"; o.frequency.value = freq;\n  g.gain.setValueAtTime(0.25, ac.currentTime);\n  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.35);\n  o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.35);\n  console.log("Played Hz:", freq);\n}`,
      },
    },
    film: {
      icon: "camera", name: "Filmmakers & Motion", accent: "#ef4444",
      sub: "Motion title cards, screenplays & 16:9 storyboard drawing boards.",
      defaultGrid: "storyboard",
      docTitle: "Screenplay & Shot List",
      docTemplate: `# Scene 1 — INT. MAKER LAB - NIGHT\n\n**SHOT 1 (Wide):** Camera pans across monitors.\n\n**DIALOGUE**\nALEX: "The prototype is live."`,
      files: {
        "index.html": `<!DOCTYPE html>\n<html>\n<head><link rel="stylesheet" href="style.css"></head>\n<body>\n  <div class="title-card"><h1>STICKORE STUDIOS</h1><p>A GUILD PRODUCTION</p></div>\n  <script src="app.js"></script>\n</body>\n</html>`,
        "style.css": `body { margin:0; background:#000; color:#fff; display:flex; align-items:center; justify-content:center; height:100vh; font-family:sans-serif; overflow:hidden; }\n.title-card { text-align:center; animation: fadeUp 2s ease infinite alternate; }\nh1 { letter-spacing:8px; color:#f87171; }\n@keyframes fadeUp { from { opacity:0.3; transform:scale(0.96); } to { opacity:1; transform:scale(1.03); } }`,
        "app.js": `console.log("Motion title card running at 60fps.");`,
      },
    },
    hardware: {
      icon: "tools", name: "Hardware, Robotics & Rescue", accent: "#10b981",
      sub: "Sensor logic simulators, pinout docs & schematic circuit boards.",
      defaultGrid: "blueprint",
      docTitle: "Wiring & Pinout Specification",
      docTemplate: `# Robotics Spec\n\n## Pin Mapping\n- D2: Ultrasonic Trig\n- D3: Ultrasonic Echo\n- D9: Left Motor PWM\n- D10: Right Motor PWM`,
      files: {
        "index.html": `<!DOCTYPE html>\n<html>\n<head><link rel="stylesheet" href="style.css"></head>\n<body>\n  <div class="panel">\n    <h3>Rover Distance Sim</h3>\n    <input type="range" id="dist" min="5" max="200" value="80"/>\n    <div id="status">Clear: 80 cm</div>\n  </div>\n  <script src="app.js"></script>\n</body>\n</html>`,
        "style.css": `body { margin:0; background:#06140e; color:#d1fae5; font-family:monospace; display:flex; align-items:center; justify-content:center; height:100vh; }\n.panel { border:1px solid #10b981; padding:20px; border-radius:12px; text-align:center; width:260px; }\n#status { margin-top:10px; font-weight:700; }`,
        "app.js": `document.getElementById("dist").addEventListener("input", e => {\n  const d = +e.target.value;\n  const msg = d < 30 ? "OBSTACLE STOP (" + d + " cm)" : "Clear (" + d + " cm)";\n  document.getElementById("status").textContent = msg;\n  console.log("Sensor:", msg);\n});`,
      },
    },
    brand: {
      icon: "sparkle", name: "Brand, UI/UX & Growth", accent: "#ffd60a",
      sub: "Glass UI components, launch copywriting & brand identity boards.",
      defaultGrid: "dot",
      docTitle: "Brand Voice & Launch Checklist",
      docTemplate: `# Brand Playbook\n\n## Tagline\nBuild bold. Ship together.\n\n## Color Tokens\n- Primary: #0A84FF\n- Accent: #FFD60A`,
      files: {
        "index.html": `<!DOCTYPE html>\n<html>\n<head><link rel="stylesheet" href="style.css"></head>\n<body>\n  <div class="glass"><h3>Brand Kit Card</h3><p>Clean hierarchy and glass depth.</p><button>Get Started</button></div>\n  <script src="app.js"></script>\n</body>\n</html>`,
        "style.css": `body { margin:0; background:radial-gradient(circle at top,#1e293b,#09090b); color:#fff; font-family:-apple-system,sans-serif; display:flex; align-items:center; justify-content:center; height:100vh; }\n.glass { background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.2); backdrop-filter:blur(16px); padding:24px; border-radius:20px; width:250px; }\nbutton { background:#ffd60a; color:#09090b; border:none; padding:9px 14px; border-radius:10px; font-weight:800; cursor:pointer; }`,
        "app.js": `console.log("Brand UI Kit mounted.");`,
      },
    },
  };

  const spState = {
    mode: "code",
    drawTool: "pen",
    drawing: false,
    startPt: null,
    undoStack: [],
    snapshotImage: null,
  };

  function escSp(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function makeInitialGuildData(guildId) {
    const meta = GUILD_META[guildId] || GUILD_META.web;
    const projId = "proj_" + guildId + "_1";
    const filesCopy = {};
    Object.entries(meta.files).forEach(([k, v]) => { filesCopy[k] = v; });
    return {
      activeProjectId: projId,
      activeFile: "index.html",
      projects: [
        {
          id: projId,
          name: `${guildId}-starter`,
          files: filesCopy,
        },
      ],
      docTitle: meta.docTitle,
      docBody: meta.docTemplate,
      drawingDataUrl: "",
      gridMode: meta.defaultGrid || "dot",
    };
  }

  function getSpacesStore() {
    let raw = null;
    try { raw = JSON.parse(storeGet(STORAGE_SPACES_KEY)); } catch {}
    if (!raw || typeof raw !== "object" || !raw.guilds) {
      raw = { activeGuildId: "web", guilds: {} };
    }
    let changed = false;
    Object.keys(GUILD_META).forEach((gid) => {
      if (!raw.guilds[gid] || !Array.isArray(raw.guilds[gid].projects) || !raw.guilds[gid].projects.length) {
        raw.guilds[gid] = makeInitialGuildData(gid);
        changed = true;
      } else {
        raw.guilds[gid].projects.forEach((p) => {
          if (p.name && /[,/]/.test(p.name)) {
            p.name = `${gid}-starter`;
            changed = true;
          }
        });
      }
    });
    if (!GUILD_META[raw.activeGuildId]) raw.activeGuildId = "web";
    if (changed) saveSpacesStore(raw);
    return raw;
  }

  function saveSpacesStore(d) {
    storeSet(STORAGE_SPACES_KEY, JSON.stringify(d));
  }

  function getActiveGuildBundle() {
    const store = getSpacesStore();
    const gid = store.activeGuildId;
    const gData = store.guilds[gid];
    const proj = gData.projects.find((p) => p.id === gData.activeProjectId) || gData.projects[0];
    gData.activeProjectId = proj.id;
    const fileKeys = Object.keys(proj.files);
    if (!proj.files[gData.activeFile] && proj.files[gData.activeFile] !== "") {
      gData.activeFile = fileKeys[0] || "index.html";
    }
    return { store, gid, meta: GUILD_META[gid], gData, proj };
  }

  function renderGuildRail() {
    const rail = document.getElementById("sp-guild-rail");
    if (!rail) return;
    const { gid } = getActiveGuildBundle();
    rail.innerHTML = "";
    Object.entries(GUILD_META).forEach(([id, meta]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "srv-icon-btn" + (id === gid ? " active" : "");
      b.title = `${meta.name} Space`;
      b.innerHTML = spSvg(meta.icon);
      if (id === gid) b.style.boxShadow = `0 0 0 2px ${meta.accent}`;
      b.addEventListener("click", () => {
        const s = getSpacesStore();
        s.activeGuildId = id;
        saveSpacesStore(s);
        spState.undoStack = [];
        renderSpacesWorkspace();
      });
      rail.appendChild(b);
    });
  }

  function renderSpacesWorkspace() {
    renderGuildRail();
    const { gid, meta, gData, proj } = getActiveGuildBundle();

    const badge = document.getElementById("sp-guild-badge");
    badge.innerHTML = `${spSvg(meta.icon)} ${escSp(meta.name)}`;
    badge.style.borderColor = meta.accent;
    document.getElementById("sp-guild-subtitle").textContent = meta.sub;

    const pSel = document.getElementById("sp-project-select");
    pSel.innerHTML = gData.projects.map((p) => `<option value="${escSp(p.id)}">${escSp(p.name)}</option>`).join("");
    pSel.value = proj.id;

    const fList = document.getElementById("sp-file-list");
    fList.innerHTML = "";
    Object.keys(proj.files).forEach((fname) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "srv-ch-btn" + (fname === gData.activeFile ? " active" : "");
      const ico = fname.endsWith(".html") ? "code" : fname.endsWith(".css") ? "palette" : fname.endsWith(".js") ? "zap" : fname.endsWith(".png") ? "image" : "file";
      btn.innerHTML = `${spSvg(ico)} <span>${escSp(fname)}</span>`;
      btn.addEventListener("click", () => {
        const s = getSpacesStore();
        s.guilds[gid].activeFile = fname;
        saveSpacesStore(s);
        renderCodeEditor();
        renderSpacesWorkspace();
      });
      fList.appendChild(btn);
    });

    document.querySelectorAll("[data-sp-mode]").forEach((b) => b.classList.toggle("active", b.dataset.spMode === spState.mode));
    ["code", "write", "draw", "publish"].forEach((m) => {
      const pane = document.getElementById(`sp-pane-${m}`);
      if (pane) pane.hidden = spState.mode !== m;
    });

    if (spState.mode === "code") { renderCodeEditor(); runCodespacePreview(); }
    if (spState.mode === "write") renderWritePane();
    if (spState.mode === "draw") loadGuildCanvas();
    if (spState.mode === "publish") renderPublishPane();
  }

  document.getElementById("sp-project-select")?.addEventListener("change", (e) => {
    const s = getSpacesStore();
    s.guilds[s.activeGuildId].activeProjectId = e.target.value;
    saveSpacesStore(s);
    renderSpacesWorkspace();
  });

  document.getElementById("sp-new-project-btn")?.addEventListener("click", () => {
    const { gid, meta } = getActiveGuildBundle();
    const rawName = prompt(`New project name inside ${meta.name}:`, `my-${gid}-app`);
    if (!rawName) return;
    const clean = rawName.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-") || `proj-${Date.now()}`;
    const s = getSpacesStore();
    const newId = "proj_" + Date.now();
    const filesCopy = {};
    Object.entries(meta.files).forEach(([k, v]) => { filesCopy[k] = v; });
    s.guilds[gid].projects.unshift({ id: newId, name: clean, files: filesCopy });
    s.guilds[gid].activeProjectId = newId;
    s.guilds[gid].activeFile = Object.keys(filesCopy)[0];
    saveSpacesStore(s);
    renderSpacesWorkspace();
  });

  document.getElementById("sp-new-file-btn")?.addEventListener("click", () => {
    const fname = prompt("New filename (e.g. utils.js, notes.md, data.json):", "notes.md");
    if (!fname) return;
    const clean = fname.trim().replace(/[^\w.\-]/g, "");
    if (!clean) return;
    const s = getSpacesStore();
    const g = s.guilds[s.activeGuildId];
    const p = g.projects.find((x) => x.id === g.activeProjectId);
    if (!p) return;
    if (p.files[clean] === undefined) p.files[clean] = clean.endsWith(".json") ? "{\n  \n}" : "";
    g.activeFile = clean;
    saveSpacesStore(s);
    spState.mode = "code";
    renderSpacesWorkspace();
  });

  document.getElementById("sp-del-file-btn")?.addEventListener("click", () => {
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
    if (!p) return;
    const keys = Object.keys(p.files);
    if (keys.length <= 1) { alert("A project needs at least 1 file."); return; }
    if (!confirm(`Delete "${g.activeFile}" from ${p.name}?`)) return;
    delete p.files[g.activeFile];
    g.activeFile = Object.keys(p.files)[0];
    saveSpacesStore(s);
    renderSpacesWorkspace();
  });

  document.querySelectorAll("[data-sp-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      spState.mode = btn.dataset.spMode;
      renderSpacesWorkspace();
    });
  });

  document.getElementById("sp-open-server-btn")?.addEventListener("click", () => {
    const { gid } = getActiveGuildBundle();
    if (typeof window.getServersData === "function" && typeof window.openSpecificGuildServer === "function") {
      const sd = window.getServersData();
      const match = sd.servers.find((x) => x.guild === gid);
      if (match) window.openSpecificGuildServer(match.id);
      else showView("servers");
    } else showView("servers");
  });

  /* MODE 1: CODE EDITOR + LIVE SANDBOX + TERMINAL */
  const codeEditor = document.getElementById("sp-code-editor");
  const lineNums = document.getElementById("sp-line-nums");

  function updateLineNumbers() {
    if (!codeEditor || !lineNums) return;
    const count = Math.max(1, codeEditor.value.split("\n").length);
    lineNums.textContent = Array.from({ length: count }, (_, i) => i + 1).join("\n");
  }

  function renderCodeEditor() {
    const { gData, proj } = getActiveGuildBundle();
    const fname = gData.activeFile;
    const content = proj.files[fname] ?? "";
    document.getElementById("sp-active-filename").textContent = `${proj.name} / ${fname}`;

    const isImg = content.startsWith("data:image/");
    codeEditor.hidden = isImg;
    lineNums.hidden = isImg;
    const imgPrev = document.getElementById("sp-file-img-preview");
    if (isImg) {
      const safe = typeof window.safeImgUrl === "function" ? window.safeImgUrl(content) : "";
      if (safe) { imgPrev.src = safe; imgPrev.hidden = false; } else { imgPrev.hidden = true; }
    } else {
      imgPrev.hidden = true;
      codeEditor.value = content;
      updateLineNumbers();
    }
  }

  let _codeSaveTimer = null;
  codeEditor?.addEventListener("input", () => {
    updateLineNumbers();
    document.getElementById("sp-save-status").textContent = "Saving...";
    clearTimeout(_codeSaveTimer);
    _codeSaveTimer = setTimeout(() => {
      const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
      if (p && !String(p.files[g.activeFile] || "").startsWith("data:image/")) {
        p.files[g.activeFile] = codeEditor.value;
        saveSpacesStore(s);
        document.getElementById("sp-save-status").textContent = "Saved";
      }
    }, 280);
  });

  codeEditor?.addEventListener("scroll", () => { lineNums.scrollTop = codeEditor.scrollTop; });
  codeEditor?.addEventListener("keydown", (e) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const start = codeEditor.selectionStart, end = codeEditor.selectionEnd;
      codeEditor.value = codeEditor.value.slice(0, start) + "  " + codeEditor.value.slice(end);
      codeEditor.selectionStart = codeEditor.selectionEnd = start + 2;
      codeEditor.dispatchEvent(new Event("input"));
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
      if (p) { p.files[g.activeFile] = codeEditor.value; saveSpacesStore(s); }
      document.getElementById("sp-save-status").textContent = "Saved";
      runCodespacePreview();
    }
  });

  function appendTermLine(text, kind = "info") {
    const out = document.getElementById("sp-terminal-out");
    if (!out) return;
    const div = document.createElement("div");
    div.className = "sp-term-line " + kind;
    div.textContent = text;
    out.appendChild(div);
    out.scrollTop = out.scrollHeight;
  }

  function buildCombinedHtml(proj) {
    let html = proj.files["index.html"] || `<!DOCTYPE html><html><body style="font-family:sans-serif;color:#fff;background:#0b0b0d;padding:20px;"><h3>${escSp(proj.name)}</h3><p>Add an index.html file to render UI.</p></body></html>`;
    const css = proj.files["style.css"] || "";
    const js = proj.files["app.js"] || "";

    const consoleBridge = `<script>
      (function(){
        const send = (kind, args) => {
          try { parent.postMessage({ source: "stickore-codespace", kind, text: Array.from(args).map(a => typeof a === "object" ? JSON.stringify(a) : String(a)).join(" ") }, "*"); } catch {}
        };
        const oLog = console.log, oErr = console.error, oWarn = console.warn;
        console.log = function(){ send("log", arguments); oLog.apply(console, arguments); };
        console.warn = function(){ send("warn", arguments); oWarn.apply(console, arguments); };
        console.error = function(){ send("err", arguments); oErr.apply(console, arguments); };
        window.addEventListener("error", e => send("err", [e.message]));
      })();
    <\/script>`;

    html = html.replace(/<link[^>]*href=["']style\.css["'][^>]*>/gi, `<style>${css}</style>`);
    html = html.replace(/<script[^>]*src=["']app\.js["'][^>]*><\/script>/gi, `<script>${js}<\/script>`);
    if (!html.includes(css) && css) html = html.replace("</head>", `<style>${css}</style></head>`);
    if (!html.includes(js) && js) html = html.replace("</body>", `<script>${js}<\/script></body>`);

    if (html.includes("<head>")) html = html.replace("<head>", "<head>" + consoleBridge);
    else html = consoleBridge + html;
    return html;
  }

  function runCodespacePreview() {
    const { meta, proj } = getActiveGuildBundle();
    const frame = document.getElementById("sp-preview-frame");
    if (!frame) return;
    frame.srcdoc = buildCombinedHtml(proj);
    appendTermLine(`Running [${meta.name}] ${proj.name}...`, "sys");
  }

  window.addEventListener("message", (ev) => {
    const frame = document.getElementById("sp-preview-frame");
    if (!frame || ev.source !== frame.contentWindow || ev.data?.source !== "stickore-codespace") return;
    const prefix = ev.data.kind === "err" ? "ERR " : ev.data.kind === "warn" ? "WARN " : "> ";
    appendTermLine(prefix + ev.data.text, ev.data.kind);
  });

  document.getElementById("sp-run-btn")?.addEventListener("click", runCodespacePreview);
  document.getElementById("sp-clear-term-btn")?.addEventListener("click", () => { document.getElementById("sp-terminal-out").innerHTML = ""; });
  document.getElementById("sp-terminal-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const inp = document.getElementById("sp-terminal-input"), raw = inp.value.trim();
    if (!raw) return;
    inp.value = "";
    appendTermLine(`$ ${raw}`, "cmd");
    const [cmd, ...args] = raw.split(/\s+/);
    const { meta, gData, proj } = getActiveGuildBundle();

    if (cmd === "help") appendTermLine("Commands: help, ls, run, cat <file>, touch <file>, guild, clear", "sys");
    else if (cmd === "ls") appendTermLine(Object.keys(proj.files).join("   "), "log");
    else if (cmd === "run") runCodespacePreview();
    else if (cmd === "clear") document.getElementById("sp-terminal-out").innerHTML = "";
    else if (cmd === "guild") appendTermLine(`${meta.name} | Project: ${proj.name}`, "sys");
    else if (cmd === "cat") {
      const f = args[0];
      appendTermLine(proj.files[f] !== undefined ? String(proj.files[f]).slice(0, 800) : `File not found: ${f}`, "log");
    } else if (cmd === "touch" && args[0]) {
      const s = getSpacesStore(), fn = args[0].replace(/[^\w.\-]/g, "");
      const p = s.guilds[s.activeGuildId].projects.find((x) => x.id === gData.activeProjectId);
      if (p && fn) { p.files[fn] = p.files[fn] ?? ""; s.guilds[s.activeGuildId].activeFile = fn; saveSpacesStore(s); renderSpacesWorkspace(); appendTermLine(`Created ${fn}`, "sys"); }
    } else appendTermLine(`Unknown command: ${cmd}. Type 'help'.`, "warn");
  });

  /* MODE 2: WRITE STUDIO */
  function renderWritePane() {
    const { gData } = getActiveGuildBundle();
    document.getElementById("sp-doc-title").value = gData.docTitle || "";
    document.getElementById("sp-doc-editor").value = gData.docBody || "";
    updateDocPreview();
  }

  function updateDocPreview() {
    const text = document.getElementById("sp-doc-editor").value;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    document.getElementById("sp-doc-stats").textContent = `${words} words • ${Math.max(1, Math.ceil(words / 180))} min read`;

    const html = escSp(text)
      .replace(/^### (.*)$/gm, "<h3>$1</h3>")
      .replace(/^## (.*)$/gm, "<h2>$1</h2>")
      .replace(/^# (.*)$/gm, "<h1>$1</h1>")
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.*?)\*/g, "<em>$1</em>")
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/^- \[ \] (.*)$/gm, "[ ] $1")
      .replace(/^- \[x\] (.*)$/gm, "[x] $1")
      .replace(/^- (.*)$/gm, "• $1");
    document.getElementById("sp-doc-preview").innerHTML = html;
  }

  document.getElementById("sp-doc-title")?.addEventListener("input", (e) => {
    const s = getSpacesStore();
    s.guilds[s.activeGuildId].docTitle = e.target.value;
    saveSpacesStore(s);
  });
  document.getElementById("sp-doc-editor")?.addEventListener("input", (e) => {
    const s = getSpacesStore();
    s.guilds[s.activeGuildId].docBody = e.target.value;
    saveSpacesStore(s);
    updateDocPreview();
  });

  document.querySelectorAll("[data-md-fmt]").forEach((b) => {
    b.addEventListener("click", () => {
      const ed = document.getElementById("sp-doc-editor"), fmt = b.dataset.mdFmt;
      const snip = fmt === "h1" ? "\n# Heading\n" : fmt === "h2" ? "\n## Section\n" : fmt === "bold" ? "**bold text**" : fmt === "code" ? "\n```\n// code\n```\n" : "\n- [ ] Task item";
      const pos = ed.selectionStart;
      ed.value = ed.value.slice(0, pos) + snip + ed.value.slice(ed.selectionEnd);
      ed.dispatchEvent(new Event("input"));
      ed.focus();
    });
  });

  document.getElementById("sp-doc-template-btn")?.addEventListener("click", () => {
    const { meta } = getActiveGuildBundle();
    if (!confirm(`Reset document in ${meta.name} to its Guild starter template?`)) return;
    const s = getSpacesStore();
    s.guilds[s.activeGuildId].docTitle = meta.docTitle;
    s.guilds[s.activeGuildId].docBody = meta.docTemplate;
    saveSpacesStore(s);
    renderWritePane();
  });

  document.getElementById("sp-doc-save-file-btn")?.addEventListener("click", () => {
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
    if (!p) return;
    p.files["README.md"] = `# ${g.docTitle || "Notes"}\n\n${g.docBody || ""}`;
    g.activeFile = "README.md";
    saveSpacesStore(s);
    alert("Saved to README.md in this Guild's project.");
  });

  document.getElementById("sp-doc-dl-btn")?.addEventListener("click", () => {
    const { gData } = getActiveGuildBundle();
    const md = `# ${gData.docTitle}\n\n${gData.docBody}`;
    const a = document.createElement("a");
    a.href = "data:text/markdown;charset=utf-8," + encodeURIComponent(md);
    a.download = `${(gData.docTitle || "doc").toLowerCase().replace(/\s+/g, "-")}.md`;
    a.click();
  });

  /* MODE 3: DRAW & WHITEBOARD STUDIO */
  const drawCanvas = document.getElementById("sp-draw-canvas");
  const drawCtx = drawCanvas ? drawCanvas.getContext("2d") : null;

  function drawGuildGridBackdrop(ctx, mode) {
    const w = ctx.canvas.width, h = ctx.canvas.height;
    ctx.save();
    if (mode === "blueprint") {
      ctx.fillStyle = "#082038"; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.16)"; ctx.lineWidth = 1;
      for (let x = 0; x <= w; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y <= h; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    } else if (mode === "storyboard") {
      ctx.fillStyle = "#111115"; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(248, 113, 113, 0.45)"; ctx.lineWidth = 2;
      const fw = 250, fh = 142;
      for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
        const fx = 28 + c * (fw + 36), fy = 75 + r * (fh + 58);
        ctx.strokeRect(fx, fy, fw, fh);
        ctx.fillStyle = "rgba(248, 113, 113, 0.65)"; ctx.font = "bold 11px system-ui";
        ctx.fillText(`FRAME ${r * 3 + c + 1} (16:9)`, fx, fy - 7);
      }
    } else if (mode === "pixel") {
      ctx.fillStyle = "#121218"; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)"; ctx.lineWidth = 1;
      for (let x = 0; x <= w; x += 20) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y <= h; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    } else if (mode === "light") {
      ctx.fillStyle = "#f8fafc"; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
      for (let x = 20; x < w; x += 24) for (let y = 20; y < h; y += 24) ctx.fillRect(x, y, 2, 2);
    } else {
      ctx.fillStyle = "#0b0d14"; ctx.fillRect(0, 0, w, h);
      if (mode === "dot") {
        ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
        for (let x = 20; x < w; x += 24) for (let y = 20; y < h; y += 24) ctx.fillRect(x, y, 2, 2);
      }
    }
    ctx.restore();
  }

  function loadGuildCanvas() {
    if (!drawCtx) return;
    const { gData } = getActiveGuildBundle();
    document.getElementById("sp-draw-grid").value = gData.gridMode || "dot";
    drawGuildGridBackdrop(drawCtx, gData.gridMode || "dot");
    const safe = gData.drawingDataUrl && typeof window.safeImgUrl === "function" ? window.safeImgUrl(gData.drawingDataUrl) : "";
    if (safe) {
      const im = new Image();
      im.onload = () => {
        drawGuildGridBackdrop(drawCtx, gData.gridMode || "dot");
        drawCtx.drawImage(im, 0, 0, drawCanvas.width, drawCanvas.height);
      };
      im.src = safe;
    }
  }

  function saveGuildCanvasData() {
    if (!drawCanvas) return;
    const s = getSpacesStore();
    s.guilds[s.activeGuildId].drawingDataUrl = drawCanvas.toDataURL("image/png");
    saveSpacesStore(s);
  }

  function pushDrawUndo() {
    if (!drawCanvas) return;
    spState.undoStack.push(drawCanvas.toDataURL("image/png"));
    if (spState.undoStack.length > 15) spState.undoStack.shift();
  }

  function getDrawCoords(e) {
    const r = drawCanvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * drawCanvas.width) / r.width, y: ((e.clientY - r.top) * drawCanvas.height) / r.height };
  }

  document.querySelectorAll("[data-draw-tool]").forEach((b) => {
    b.addEventListener("click", () => {
      spState.drawTool = b.dataset.drawTool;
      document.querySelectorAll("[data-draw-tool]").forEach((x) => x.classList.toggle("active", x === b));
    });
  });

  document.getElementById("sp-draw-size")?.addEventListener("input", (e) => {
    document.getElementById("sp-draw-size-val").textContent = e.target.value;
  });

  document.getElementById("sp-draw-grid")?.addEventListener("change", (e) => {
    const s = getSpacesStore();
    s.guilds[s.activeGuildId].gridMode = e.target.value;
    saveSpacesStore(s);
    loadGuildCanvas();
  });

  drawCanvas?.addEventListener("pointerdown", (e) => {
    const pt = getDrawCoords(e);
    pushDrawUndo();
    const color = document.getElementById("sp-draw-color").value;
    const size = parseInt(document.getElementById("sp-draw-size").value, 10) || 4;

    if (spState.drawTool === "text") {
      const txt = document.getElementById("sp-draw-text-inp").value.trim() || prompt("Stamp label:", "Note") || "";
      if (txt) {
        drawCtx.save();
        drawCtx.fillStyle = color;
        drawCtx.font = `bold ${Math.max(14, size * 3)}px system-ui`;
        drawCtx.fillText(txt, pt.x, pt.y);
        drawCtx.restore();
        saveGuildCanvasData();
      }
      return;
    }

    spState.drawing = true;
    spState.startPt = pt;
    if (spState.drawTool === "pen" || spState.drawTool === "eraser") {
      drawCtx.beginPath();
      drawCtx.moveTo(pt.x, pt.y);
    } else {
      spState.snapshotImage = drawCtx.getImageData(0, 0, drawCanvas.width, drawCanvas.height);
    }
  });

  drawCanvas?.addEventListener("pointermove", (e) => {
    if (!spState.drawing) return;
    const pt = getDrawCoords(e);
    const color = document.getElementById("sp-draw-color").value;
    const size = parseInt(document.getElementById("sp-draw-size").value, 10) || 4;

    if (spState.drawTool === "pen" || spState.drawTool === "eraser") {
      drawCtx.save();
      drawCtx.lineCap = "round"; drawCtx.lineJoin = "round";
      drawCtx.lineWidth = spState.drawTool === "eraser" ? size * 3 : size;
      drawCtx.strokeStyle = spState.drawTool === "eraser" ? "#0b0d14" : color;
      drawCtx.lineTo(pt.x, pt.y);
      drawCtx.stroke();
      drawCtx.restore();
      return;
    }

    if (spState.snapshotImage) drawCtx.putImageData(spState.snapshotImage, 0, 0);
    drawCtx.save();
    drawCtx.strokeStyle = color; drawCtx.lineWidth = size;
    if (spState.drawTool === "line") {
      drawCtx.beginPath(); drawCtx.moveTo(spState.startPt.x, spState.startPt.y); drawCtx.lineTo(pt.x, pt.y); drawCtx.stroke();
    } else if (spState.drawTool === "rect") {
      drawCtx.strokeRect(spState.startPt.x, spState.startPt.y, pt.x - spState.startPt.x, pt.y - spState.startPt.y);
    } else if (spState.drawTool === "circle") {
      const r = Math.hypot(pt.x - spState.startPt.x, pt.y - spState.startPt.y);
      drawCtx.beginPath(); drawCtx.arc(spState.startPt.x, spState.startPt.y, r, 0, Math.PI * 2); drawCtx.stroke();
    }
    drawCtx.restore();
  });

  drawCanvas?.addEventListener("pointerup", () => {
    if (!spState.drawing) return;
    spState.drawing = false;
    spState.snapshotImage = null;
    saveGuildCanvasData();
  });

  document.getElementById("sp-draw-undo-btn")?.addEventListener("click", () => {
    const prev = spState.undoStack.pop();
    if (!prev || !drawCtx) return;
    const im = new Image();
    im.onload = () => {
      drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
      drawCtx.drawImage(im, 0, 0);
      saveGuildCanvasData();
    };
    im.src = prev;
  });

  document.getElementById("sp-draw-clear-btn")?.addEventListener("click", () => {
    const { gData } = getActiveGuildBundle();
    pushDrawUndo();
    drawGuildGridBackdrop(drawCtx, gData.gridMode || "dot");
    saveGuildCanvasData();
  });

  document.getElementById("sp-draw-save-file-btn")?.addEventListener("click", () => {
    if (!drawCanvas) return;
    const url = drawCanvas.toDataURL("image/png");
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
    if (!p) return;
    const fname = `sketch-${Date.now().toString().slice(-4)}.png`;
    p.files[fname] = url;
    g.drawingDataUrl = url;
    saveSpacesStore(s);
    renderSpacesWorkspace();
    alert(`Saved drawing as "${fname}" in ${p.name}.`);
  });

  document.getElementById("sp-draw-dl-btn")?.addEventListener("click", () => {
    if (!drawCanvas) return;
    const { gid } = getActiveGuildBundle();
    const a = document.createElement("a");
    a.href = drawCanvas.toDataURL("image/png");
    a.download = `stickore-${gid}-sketch.png`;
    a.click();
  });

  /* MODE 4: PUBLISH & EXPORT FROM GUILD SPACE */
  function renderPublishPane() {
    const { meta, gData, proj } = getActiveGuildBundle();
    const titleInp = document.getElementById("sp-pub-title");
    if (titleInp && !titleInp.value) titleInp.value = proj.name;
    const list = document.getElementById("sp-pub-assets-list");
    list.innerHTML = `
      <div class="layer-row"><span><strong>Guild Space:</strong> ${escSp(meta.name)}</span></div>
      <div class="layer-row"><span><strong>Project Files:</strong> ${Object.keys(proj.files).length} files (${escSp(Object.keys(proj.files).join(", "))})</span></div>
      <div class="layer-row"><span><strong>Document:</strong> ${escSp(gData.docTitle || "Untitled")}</span></div>
      <div class="layer-row"><span><strong>Whiteboard Sketch:</strong> ${gData.drawingDataUrl ? "Saved" : "Blank"}</span></div>
    `;
  }

  document.getElementById("sp-export-html-btn")?.addEventListener("click", () => {
    const { proj } = getActiveGuildBundle();
    const html = buildCombinedHtml(proj);
    const blob = new Blob([html], { type: "text/html" });
    const u = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = u; a.download = `${proj.name}.html`; a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1200);
  });

  document.getElementById("sp-pub-app-btn")?.addEventListener("click", () => {
    if (typeof window.getHubData !== "function") return;
    const { gid, proj } = getActiveGuildBundle();
    const title = document.getElementById("sp-pub-title").value.trim() || proj.name;
    const desc = document.getElementById("sp-pub-desc").value.trim() || `Built inside the ${gid} Guild Space.`;
    const price = Math.max(0, parseInt(document.getElementById("sp-pub-price").value, 10) || 0);
    const h = window.getHubData();
    h.apps.unshift({ id: uid("app_"), title, creator: state.user, guild: gid, tag: "Guild Build", price, desc, url: "", htmlCode: buildCombinedHtml(proj), upvotes: 1, comments: [] });
    window.saveHubData(h);
    alert(`Published "${title}" to Marketplace!`);
    showView("sellers");
    document.querySelector('[data-market-part="others"]')?.click();
  });

  document.getElementById("sp-pub-doc-btn")?.addEventListener("click", () => {
    if (typeof window.getHubData !== "function") return;
    const { gid, meta, gData } = getActiveGuildBundle();
    const h = window.getHubData();
    h.articles.unshift({
      id: uid("art_"), journal: `${meta.name} Journal`, title: gData.docTitle || "Guild Draft",
      author: state.user, guild: gid, topic: "Journal", access: "free", price: 0, previewPct: 1, guildOnly: false, likes: 0,
      body: gData.docBody || "",
    });
    window.saveHubData(h);
    alert("Published your Guild Document to Newsstand!");
    showView("newsstand");
  });

  document.getElementById("sp-pub-art-btn")?.addEventListener("click", () => {
    const { gid, gData, proj } = getActiveGuildBundle();
    const rawUrl = gData.drawingDataUrl || (drawCanvas ? drawCanvas.toDataURL("image/png") : "");
    const imgUrl = typeof window.safeImgUrl === "function" ? window.safeImgUrl(rawUrl) : "";
    if (!imgUrl) { alert("Draw something on the Guild Whiteboard first."); return; }
    const title = document.getElementById("sp-pub-title").value.trim() || `${proj.name} Sketch`;
    const price = Math.max(0, parseInt(document.getElementById("sp-pub-price").value, 10) || 0);
    const p = getPlatformData();
    p.marketItems.unshift({ id: uid("mkt_"), title, category: "Design", guild: gid, seller: state.user, price, maxCopies: 0, remaining: 0, hash: uid("h_"), imgSrc: imgUrl });
    savePlatformData(p);
    alert(`Published sketch "${title}" to Marketplace!`);
    showView("sellers");
    document.querySelector('[data-market-part="designs"]')?.click();
  });

  document.getElementById("sp-share-srv-btn")?.addEventListener("click", () => {
    if (typeof window.getServersData !== "function") return;
    const { gid, gData, proj } = getActiveGuildBundle();
    const sd = window.getServersData();
    const srv = sd.servers.find((x) => x.guild === gid) || sd.servers[0];
    if (!srv) return;
    const safeImg = typeof window.safeImgUrl === "function" ? window.safeImgUrl(gData.drawingDataUrl) : "";
    sd.messages.push({
      id: uid("m_"), serverId: srv.id, channelId: "wip-critique",
      author: state.user, role: "Guild Builder",
      text: `Shared from Guild Space [${proj.name}]: ${document.getElementById("sp-pub-desc").value.trim() || gData.docTitle || "Check out my latest WIP."}`,
      imgSrc: safeImg, pinned: false, forkedFrom: null,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), replies: [],
    });
    window.saveServersData(sd);
    window.openSpecificGuildServer(srv.id);
  });

  window.openGuildSpace = function (guildId) {
    const s = getSpacesStore();
    if (GUILD_META[guildId]) s.activeGuildId = guildId;
    saveSpacesStore(s);
    showView("spaces");
  };

  window.onSpacesViewOpen = renderSpacesWorkspace;
})();
