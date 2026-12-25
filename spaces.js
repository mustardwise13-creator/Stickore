/* =========================================================
   spaces.js — Adaptive Per-Guild Workspaces, Apps & Files
   ========================================================= */

(function () {
  const STORAGE_SPACES_KEY = "stickore_guild_spaces_v1";
  const MAX_INLINE_BYTES = 2 * 1024 * 1024; // 2 MB inline limit for localStorage safety

  const ALL_MODES = [
    { id: "code",    label: "Code",         icon: "code" },
    { id: "write",   label: "Write",        icon: "pen" },
    { id: "draw",    label: "Draw",         icon: "palette" },
    { id: "tasks",   label: "Tasks",        icon: "layers" },
    { id: "apps",    label: "Apps & Files", icon: "folder" },
    { id: "publish", label: "Publish",      icon: "rocket" },
  ];

  function spSvg(name) {
    if (typeof window.uiIcon === "function") return window.uiIcon(name);
    return `<svg class="ui-ico" aria-hidden="true"><use href="#ico-${name}"></use></svg>`;
  }

  function escSp(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrlSp(u) {
    if (typeof window.safeHttpUrl === "function") return window.safeHttpUrl(u);
    try { const p = new URL(String(u)); return p.protocol === "http:" || p.protocol === "https:" ? p.href : ""; }
    catch { return ""; }
  }

  function safeImgSp(u) {
    if (typeof window.safeImgUrl === "function") return window.safeImgUrl(u);
    const s = String(u || "").trim();
    return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(s) ? s : safeUrlSp(s);
  }

  function safeMediaDataUrl(u, kind) {
    const s = String(u || "").trim();
    if (kind === "audio") return /^data:audio\/(mpeg|mp3|wav|ogg|x-m4a|mp4|aac);base64,[A-Za-z0-9+/=]+$/i.test(s) ? s : "";
    if (kind === "video") return /^data:video\/(mp4|webm|ogg|quicktime);base64,[A-Za-z0-9+/=]+$/i.test(s) ? s : "";
    return "";
  }

  const GUILD_META = {
    game: {
      icon: "play", name: "Game Devs & Interactive", accent: "#a855f7",
      sub: "Playable builds, sprite boards, tasks & game platforms.",
      defaultModes: ["code", "draw", "tasks", "apps", "publish"],
      defaultMode: "code",
      defaultGrid: "pixel",
      appPresets: [
        { name: "Itch.io", url: "https://itch.io/dashboard", note: "Game publishing & devlogs" },
        { name: "GitHub", url: "https://github.com", note: "Source repo & issues" },
        { name: "Unity Cloud", url: "https://cloud.unity.com", note: "Builds & team assets" },
        { name: "Figma", url: "https://figma.com", note: "HUD & UI design" },
      ],
      docTitle: "Game Design Document",
      docTemplate: `# Game Design Document\n\n## Core Loop\n- Move, dodge, collect Crowns\n- Escalating wave speed\n\n## Checklist\n- [ ] Smooth loop\n- [ ] Collision & scoring`,
      snippets: [
        { label: "AABB Collision", code: `\nfunction hits(a, b) {\n  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;\n}\n` },
        { label: "WASD Keys", code: `\nconst keys = {};\naddEventListener("keydown", e => keys[e.key.toLowerCase()] = true);\naddEventListener("keyup", e => keys[e.key.toLowerCase()] = false);\n` },
      ],
      files: {
        "index.html": `<!DOCTYPE html>\n<html>\n<head><link rel="stylesheet" href="style.css"></head>\n<body>\n  <div class="hud">Score: <span id="sc">0</span></div>\n  <canvas id="g" width="420" height="260"></canvas>\n  <script src="app.js"></script>\n</body>\n</html>`,
        "style.css": `body { margin:0; background:#090612; color:#fff; font-family:sans-serif; display:flex; flex-direction:column; align-items:center; justify-content:center; height:100vh; }\n.hud { margin-bottom:8px; font-weight:700; color:#c084fc; }\ncanvas { border:2px solid #7e22ce; border-radius:12px; background:#120b24; }`,
        "app.js": `const c = document.getElementById("g"), ctx = c.getContext("2d"), sc = document.getElementById("sc");\nlet x = 210, y = 130, tx = 90, ty = 80, score = 0;\nc.addEventListener("mousemove", e => { const r = c.getBoundingClientRect(); x = e.clientX - r.left; y = e.clientY - r.top; });\nfunction loop() {\n  ctx.clearRect(0, 0, c.width, c.height);\n  ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.arc(tx, ty, 10, 0, Math.PI*2); ctx.fill();\n  ctx.fillStyle = "#a855f7"; ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI*2); ctx.fill();\n  if (Math.hypot(x-tx, y-ty) < 24) { score++; sc.textContent = score; tx = 20 + Math.random()*380; ty = 20 + Math.random()*220; console.log("Scored!", score); }\n  requestAnimationFrame(loop);\n}\nloop();`,
      },
    },
    web: {
      icon: "code", name: "Web, App & Tool Makers", accent: "#0a84ff",
      sub: "Live HTML/CSS/JS workspace, PRDs & connected dev tools.",
      defaultModes: ["code", "write", "tasks", "apps", "publish"],
      defaultMode: "code",
      defaultGrid: "dot",
      appPresets: [
        { name: "GitHub", url: "https://github.com", note: "Code repository" },
        { name: "CodePen", url: "https://codepen.io", note: "UI experiments" },
        { name: "StackBlitz", url: "https://stackblitz.com", note: "Cloud IDE" },
        { name: "Figma", url: "https://figma.com", note: "Wireframes & specs" },
      ],
      docTitle: "App Architecture & PRD",
      docTemplate: `# Web App PRD\n\n## Problem\nDescribe what tool you are building.\n\n## MVP Checklist\n- [ ] Clean responsive layout\n- [ ] Zero console errors`,
      snippets: [
        { label: "Fetch JSON", code: `\nasync function getJson(url) { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return r.json(); }\n` },
        { label: "Flex Center", code: `\n.center { display:flex; align-items:center; justify-content:center; gap:12px; }\n` },
      ],
      files: {
        "index.html": `<!DOCTYPE html>\n<html>\n<head><link rel="stylesheet" href="style.css"></head>\n<body>\n  <div class="card"><h2>Guild Web Space</h2><p id="msg">Click to test JS.</p><button id="btn">Click +1</button></div>\n  <script src="app.js"></script>\n</body>\n</html>`,
        "style.css": `body { margin:0; background:#0b0f19; color:#f8fafc; font-family:system-ui; display:flex; align-items:center; justify-content:center; height:100vh; }\n.card { background:#111827; border:1px solid #3b82f6; padding:22px; border-radius:16px; text-align:center; }\nbutton { background:#0a84ff; color:#fff; border:none; padding:10px 18px; border-radius:10px; font-weight:700; cursor:pointer; }`,
        "app.js": `let n = 0; document.getElementById("btn").addEventListener("click", () => { n++; document.getElementById("msg").textContent = "Clicks: " + n; console.log("Clicks:", n); });`,
      },
    },
    ai: {
      icon: "bot", name: "AI Bot & Agent Builders", accent: "#22d3ee",
      sub: "Prompt sandboxes, system specs & connected AI notebooks.",
      defaultModes: ["code", "write", "tasks", "apps", "publish"],
      defaultMode: "code",
      defaultGrid: "dot",
      appPresets: [
        { name: "Hugging Face", url: "https://huggingface.co", note: "Models & Spaces" },
        { name: "Google Colab", url: "https://colab.research.google.com", note: "Python notebooks" },
        { name: "Replit", url: "https://replit.com", note: "Agent hosting" },
        { name: "GitHub", url: "https://github.com", note: "Prompts & repo" },
      ],
      docTitle: "Agent Prompt Spec",
      docTemplate: `# Agent Specification\n\n## System Role\nYou are a concise, accurate tutor.\n\n## Guardrails\n- Cite sources\n- Keep replies focused`,
      snippets: [
        { label: "Intent Router", code: `\nconst intents = [{ match: /price|cost/i, reply: "Check Marketplace for prices." }];\nfunction route(msg) { const hit = intents.find(i => i.match.test(msg)); return hit ? hit.reply : "Tell me more."; }\n` },
      ],
      files: {
        "index.html": `<!DOCTYPE html>\n<html>\n<head><link rel="stylesheet" href="style.css"></head>\n<body>\n  <div class="box"><h3>Mini Agent Tester</h3><input id="q" placeholder="Type hello or help..."/><button onclick="ask()">Run</button><p id="out">Ready.</p></div>\n  <script src="app.js"></script>\n</body>\n</html>`,
        "style.css": `body { margin:0; background:#081018; color:#ecfeff; font-family:sans-serif; display:flex; align-items:center; justify-content:center; height:100vh; }\n.box { width:300px; background:#0f172a; border:1px solid #22d3ee; padding:16px; border-radius:14px; display:flex; flex-direction:column; gap:8px; }\ninput,button { padding:8px; border-radius:8px; border:none; } button { background:#06b6d4; color:#042f2e; font-weight:700; cursor:pointer; }`,
        "app.js": `const rules = { hello: "Hi builder!", help: "Try: hello, help, crowns." };\nfunction ask(){ const v = document.getElementById("q").value.toLowerCase(); const h = Object.keys(rules).find(k => v.includes(k)); document.getElementById("out").textContent = h ? rules[h] : "No match."; }`,
      },
    },
    hardware: {
      icon: "tools", name: "Hardware, Robotics & Rescue", accent: "#10b981",
      sub: "Logic sims, wiring schematics, CAD links & robotics logs.",
      defaultModes: ["code", "draw", "tasks", "apps", "publish"],
      defaultMode: "code",
      defaultGrid: "blueprint",
      appPresets: [
        { name: "Wokwi", url: "https://wokwi.com", note: "ESP32/Arduino simulator" },
        { name: "Tinkercad", url: "https://www.tinkercad.com", note: "3D & Circuits" },
        { name: "Onshape", url: "https://www.onshape.com", note: "CAD assemblies" },
        { name: "GitHub", url: "https://github.com", note: "Firmware repo" },
      ],
      docTitle: "Wiring & Pinout Spec",
      docTemplate: `# Robotics Spec\n\n## Pin Mapping\n- D2: Ultrasonic Trig\n- D3: Ultrasonic Echo\n- D9: Left Motor PWM`,
      snippets: [
        { label: "Map Range", code: `\nfunction mapVal(v, i0, i1, o0, o1) { return ((v - i0) * (o1 - o0)) / (i1 - i0) + o0; }\n` },
      ],
      files: {
        "index.html": `<!DOCTYPE html>\n<html>\n<head><link rel="stylesheet" href="style.css"></head>\n<body>\n  <div class="panel"><h3>Rover Distance Sim</h3><input type="range" id="dist" min="5" max="200" value="80"/><div id="status">Clear: 80 cm</div></div>\n  <script src="app.js"></script>\n</body>\n</html>`,
        "style.css": `body { margin:0; background:#06140e; color:#d1fae5; font-family:monospace; display:flex; align-items:center; justify-content:center; height:100vh; }\n.panel { border:1px solid #10b981; padding:20px; border-radius:12px; text-align:center; width:260px; }`,
        "app.js": `document.getElementById("dist").addEventListener("input", e => { const d = +e.target.value; document.getElementById("status").textContent = d < 30 ? "STOP (" + d + " cm)" : "Clear (" + d + " cm)"; });`,
      },
    },
    arch: {
      icon: "ruler", name: "Architects & Spatial", accent: "#38bdf8",
      sub: "Blueprint drafting, spatial briefs & linked CAD/3D models.",
      defaultModes: ["draw", "write", "tasks", "apps", "publish"],
      defaultMode: "draw",
      defaultGrid: "blueprint",
      appPresets: [
        { name: "Onshape", url: "https://www.onshape.com", note: "Cloud CAD plans" },
        { name: "Spline", url: "https://spline.design", note: "3D spatial mockups" },
        { name: "Miro", url: "https://miro.com", note: "Moodboards & flows" },
        { name: "Google Drive", url: "https://drive.google.com", note: "Large CAD/PDF files" },
      ],
      docTitle: "Spatial & Floorplan Spec",
      docTemplate: `# Spatial Specification\n\n## Dimensions\n- Scale: 1 sq = 10 cm\n- Footprint: 4.2m × 3.0m\n\n## Materials\n- Anodized aluminum & oak slats`,
      snippets: [],
      files: { "notes.md": "# Spatial Project Notes\n\nAttach CAD links inside Apps & Files." },
    },
    art: {
      icon: "palette", name: "2D/3D, Stickers & Merch", accent: "#f472b6",
      sub: "Sticker whiteboard, mirror mode, asset uploads & design apps.",
      defaultModes: ["draw", "tasks", "apps", "publish"],
      defaultMode: "draw",
      defaultGrid: "pixel",
      appPresets: [
        { name: "Photopea", url: "https://www.photopea.com", note: "PSD / PNG editor" },
        { name: "Figma", url: "https://figma.com", note: "Vector & sticker sheets" },
        { name: "Canva", url: "https://www.canva.com", note: "Merch & mockups" },
        { name: "Spline", url: "https://spline.design", note: "3D artwork" },
      ],
      docTitle: "Sticker Pack Brief",
      docTemplate: `# Sticker Pack Brief\n\n## Theme\nRetro Holographic Badges\n\n## Export Specs\n- Die-cut border: 3mm\n- 1cm gridded PNG`,
      snippets: [],
      files: { "brief.md": "# Art Brief\n\nUpload final PNGs or link Figma/Photopea in Apps & Files." },
    },
    writers: {
      icon: "pen", name: "Writers & Educators", accent: "#34d399",
      sub: "Multi-doc notebook, editorial drafts, tasks & doc integrations.",
      defaultModes: ["write", "tasks", "apps", "publish"],
      defaultMode: "write",
      defaultGrid: "light",
      appPresets: [
        { name: "Google Docs", url: "https://docs.google.com", note: "Collaborative drafts" },
        { name: "Notion", url: "https://www.notion.so", note: "Research & wikis" },
        { name: "Medium", url: "https://medium.com", note: "Long-form publishing" },
        { name: "Google Drive", url: "https://drive.google.com", note: "PDFs & handouts" },
      ],
      docTitle: "Feature Article Draft",
      docTemplate: `# Feature Headline\n\n*By Student Press*\n\n> A strong quote sets the tone.\n\n## Key Points\n- Point one\n- Point two`,
      snippets: [],
      files: { "draft.md": "# Draft Notes\n\nUse the Write tab for your full multi-doc notebook." },
    },
    audio: {
      icon: "zap", name: "Audio, Music & Voice", accent: "#f59e0b",
      sub: "Audio uploads with live player, BPM metronome, lyrics & DAW links.",
      defaultModes: ["apps", "write", "tasks", "publish"],
      defaultMode: "apps",
      defaultGrid: "dot",
      appPresets: [
        { name: "BandLab", url: "https://www.bandlab.com", note: "Online DAW & stems" },
        { name: "Soundtrap", url: "https://www.soundtrap.com", note: "Collab beat studio" },
        { name: "SoundCloud", url: "https://soundcloud.com", note: "Demo tracks & feedback" },
        { name: "Google Drive", url: "https://drive.google.com", note: "Lossless WAV stems" },
      ],
      docTitle: "Lyrics & Track Sheet",
      docTemplate: `# Track Sheet\n\n- **BPM:** 110\n- **Key:** C Minor\n\n## Verse 1\nWrite your lyrics or voiceover script here...`,
      snippets: [],
      files: { "track-sheet.md": "# Track Sheet\n\nUpload MP3/WAV demos inside Apps & Files." },
    },
    film: {
      icon: "camera", name: "Filmmakers & Motion", accent: "#ef4444",
      sub: "16:9 storyboards, screenplays, video clip uploads & review apps.",
      defaultModes: ["draw", "write", "tasks", "apps", "publish"],
      defaultMode: "draw",
      defaultGrid: "storyboard",
      appPresets: [
        { name: "Frame.io", url: "https://frame.io", note: "Timecoded video review" },
        { name: "CapCut Web", url: "https://www.capcut.com", note: "Quick cut & captions" },
        { name: "Vimeo", url: "https://vimeo.com", note: "Unlisted cut links" },
        { name: "Google Drive", url: "https://drive.google.com", note: "Raw footage folder" },
      ],
      docTitle: "Screenplay & Shot List",
      docTemplate: `# Scene 1 — INT. LAB - NIGHT\n\n**SHOT 1 (Wide):** Camera tracks across the desk.\n\n**DIALOGUE**\nALEX: "Roll camera."`,
      snippets: [],
      files: { "shots.md": "# Shot List\n\nUpload MP4/WebM test clips or link Frame.io in Apps & Files." },
    },
    brand: {
      icon: "sparkle", name: "Brand, UI/UX & Growth", accent: "#ffd60a",
      sub: "Brand playbooks, moodboards, campaign tasks & design links.",
      defaultModes: ["write", "draw", "tasks", "apps", "publish"],
      defaultMode: "write",
      defaultGrid: "dot",
      appPresets: [
        { name: "Figma", url: "https://figma.com", note: "Brand & UI systems" },
        { name: "Canva", url: "https://www.canva.com", note: "Social & pitch decks" },
        { name: "Miro", url: "https://miro.com", note: "Strategy boards" },
        { name: "Notion", url: "https://www.notion.so", note: "Launch calendar" },
      ],
      docTitle: "Brand Voice & Launch Plan",
      docTemplate: `# Brand Playbook\n\n## Tagline\nBuild bold. Ship together.\n\n## Palette\n- Surface: #08090D\n- Accent: #FFD60A`,
      snippets: [],
      files: { "brand.md": "# Brand Assets\n\nConnect Figma/Canva or upload logos in Apps & Files." },
    },
  };

  const SWATCHES = ["#38bdf8", "#f472b6", "#34d399", "#ffd60a", "#a855f7", "#f87171", "#f8fafc", "#0f172a"];

  const spState = {
    mode: "code",
    autoRun: true,
    viewport: "desktop",
    writeLayout: "split",
    fileFilter: "",
    drawTool: "pen",
    symmetry: false,
    drawing: false,
    startPt: null,
    undoStack: [],
    redoStack: [],
    snapshotImage: null,
    termHistory: [],
    termHistIdx: -1,
    findCursor: 0,
    metroTimer: null,
    metroBpm: 110,
  };

  function makeInitialGuildData(guildId) {
    const meta = GUILD_META[guildId] || GUILD_META.web;
    const projId = "proj_" + guildId + "_1";
    const docId = "doc_" + guildId + "_1";
    const filesCopy = {};
    Object.entries(meta.files).forEach(([k, v]) => { filesCopy[k] = v; });
    return {
      activeProjectId: projId,
      activeFile: Object.keys(filesCopy)[0] || "notes.md",
      enabledModes: [...meta.defaultModes],
      projects: [
        {
          id: projId,
          name: `${guildId}-starter`,
          files: filesCopy,
          snapshots: [],
          tasks: [{ id: "t1", text: "Outline goals for this project", status: "todo", prio: "med" }],
          uploads: [],
          connectedApps: [],
        },
      ],
      activeDocId: docId,
      docs: [{ id: docId, title: meta.docTitle, body: meta.docTemplate }],
      drawingDataUrl: "",
      bgRefDataUrl: "",
      gridMode: meta.defaultGrid || "dot",
    };
  }

  function getSpacesStore() {
    let raw = null;
    try { raw = JSON.parse(storeGet(STORAGE_SPACES_KEY)); } catch {}
    if (!raw || typeof raw !== "object" || !raw.guilds) raw = { activeGuildId: "web", guilds: {} };
    let changed = false;

    Object.keys(GUILD_META).forEach((gid) => {
      const meta = GUILD_META[gid];
      if (!raw.guilds[gid] || !Array.isArray(raw.guilds[gid].projects) || !raw.guilds[gid].projects.length) {
        raw.guilds[gid] = makeInitialGuildData(gid);
        changed = true;
      } else {
        const g = raw.guilds[gid];
        if (!Array.isArray(g.enabledModes) || !g.enabledModes.length) {
          g.enabledModes = [...meta.defaultModes];
          changed = true;
        }
        if (!g.enabledModes.includes("apps")) {
          const pubIdx = g.enabledModes.indexOf("publish");
          if (pubIdx >= 0) g.enabledModes.splice(pubIdx, 0, "apps"); else g.enabledModes.push("apps");
          changed = true;
        }
        g.projects.forEach((p) => {
          if (p.name && /[,/]/.test(p.name)) { p.name = `${gid}-starter`; changed = true; }
          if (!Array.isArray(p.snapshots)) { p.snapshots = []; changed = true; }
          if (!Array.isArray(p.tasks)) { p.tasks = []; changed = true; }
          if (!Array.isArray(p.uploads)) { p.uploads = []; changed = true; }
          if (!Array.isArray(p.connectedApps)) { p.connectedApps = []; changed = true; }
        });
        if (!Array.isArray(g.docs) || !g.docs.length) {
          const did = "doc_" + gid + "_1";
          g.docs = [{ id: did, title: g.docTitle || meta.docTitle, body: g.docBody || meta.docTemplate }];
          g.activeDocId = did;
          changed = true;
        }
        if (!g.activeDocId || !g.docs.some((d) => d.id === g.activeDocId)) {
          g.activeDocId = g.docs[0].id;
          changed = true;
        }
      }
    });
    if (!GUILD_META[raw.activeGuildId]) raw.activeGuildId = "web";
    if (changed) saveSpacesStore(raw);
    return raw;
  }

  function saveSpacesStore(d) { storeSet(STORAGE_SPACES_KEY, JSON.stringify(d)); }

  function getActiveGuildBundle() {
    const store = getSpacesStore();
    const gid = store.activeGuildId;
    const gData = store.guilds[gid];
    const proj = gData.projects.find((p) => p.id === gData.activeProjectId) || gData.projects[0];
    gData.activeProjectId = proj.id;
    const fileKeys = Object.keys(proj.files);
    if (proj.files[gData.activeFile] === undefined) gData.activeFile = fileKeys[0] || "notes.md";
    const doc = gData.docs.find((d) => d.id === gData.activeDocId) || gData.docs[0];
    gData.activeDocId = doc.id;
    return { store, gid, meta: GUILD_META[gid], gData, proj, doc };
  }

  function stopMetronome() {
    if (spState.metroTimer) { clearInterval(spState.metroTimer); spState.metroTimer = null; }
  }

  /* =========================================================
     GUILD RAIL, ADAPTIVE TABS & SIDEBAR
     ========================================================= */
  function renderGuildRail() {
    const rail = document.getElementById("sp-guild-rail"); if (!rail) return;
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
        stopMetronome();
        const s = getSpacesStore(); s.activeGuildId = id; saveSpacesStore(s);
        spState.mode = GUILD_META[id].defaultMode;
        if (!s.guilds[id].enabledModes.includes(spState.mode)) spState.mode = s.guilds[id].enabledModes[0];
        spState.undoStack = []; spState.redoStack = []; spState.fileFilter = "";
        const fi = document.getElementById("sp-file-filter"); if (fi) fi.value = "";
        renderSpacesWorkspace();
      });
      rail.appendChild(b);
    });
  }

  function renderTabsConfig() {
    const box = document.getElementById("sp-tabs-config"); if (!box) return;
    const { gid, gData } = getActiveGuildBundle();
    box.innerHTML = `<span class="muted small">Show tools for this Guild:</span>`;
    const row = document.createElement("div"); row.className = "chip-grid";
    ALL_MODES.forEach((m) => {
      if (m.id === "publish") return;
      const on = gData.enabledModes.includes(m.id);
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "pick-chip" + (on ? " selected" : "");
      chip.innerHTML = `${spSvg(m.icon)} ${m.label}`;
      chip.addEventListener("click", () => {
        const s = getSpacesStore(), g = s.guilds[gid];
        if (g.enabledModes.includes(m.id)) {
          if (g.enabledModes.length <= 2) { alert("Keep at least 1 active tool tab plus Publish."); return; }
          g.enabledModes = g.enabledModes.filter((x) => x !== m.id);
        } else {
          const pubIdx = g.enabledModes.indexOf("publish");
          if (pubIdx >= 0) g.enabledModes.splice(pubIdx, 0, m.id); else g.enabledModes.push(m.id);
        }
        if (!g.enabledModes.includes(spState.mode)) spState.mode = g.enabledModes[0];
        saveSpacesStore(s); renderSpacesWorkspace();
      });
      row.appendChild(chip);
    });
    box.appendChild(row);
  }

  document.getElementById("sp-customize-tabs-btn")?.addEventListener("click", () => {
    const box = document.getElementById("sp-tabs-config");
    if (box) { box.hidden = !box.hidden; if (!box.hidden) renderTabsConfig(); }
  });

  function renderSpacesWorkspace() {
    renderGuildRail();
    const { gid, meta, gData, proj } = getActiveGuildBundle();

    if (!gData.enabledModes.includes(spState.mode)) spState.mode = gData.enabledModes[0] || "apps";

    const badge = document.getElementById("sp-guild-badge");
    if (badge) { badge.innerHTML = `${spSvg(meta.icon)} ${escSp(meta.name)}`; badge.style.borderColor = meta.accent; }
    const sub = document.getElementById("sp-guild-subtitle");
    if (sub) sub.textContent = meta.sub;

    const pSel = document.getElementById("sp-project-select");
    if (pSel) {
      pSel.innerHTML = gData.projects.map((p) => `<option value="${escSp(p.id)}">${escSp(p.name)}</option>`).join("");
      pSel.value = proj.id;
    }

    // Show ONLY the tabs enabled for this Guild
    const tabBar = document.getElementById("sp-mode-tabs");
    if (tabBar) {
      const visible = ALL_MODES.filter((m) => gData.enabledModes.includes(m.id));
      tabBar.style.gridTemplateColumns = `repeat(${Math.min(visible.length, 6)}, 1fr)`;
      tabBar.innerHTML = "";
      visible.forEach((m) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn btn-toggle" + (m.id === spState.mode ? " active" : "");
        b.dataset.spMode = m.id;
        b.innerHTML = `${spSvg(m.icon)} ${m.label}`;
        b.addEventListener("click", () => {
          stopMetronome();
          spState.mode = m.id;
          renderSpacesWorkspace();
        });
        tabBar.appendChild(b);
      });
    }

    // Only show Code File Explorer & Snippets when Code tab is enabled for this Guild
    const hasCode = gData.enabledModes.includes("code");
    const filesWrap = document.getElementById("sp-files-sidebar-wrap");
    const snipsWrap = document.getElementById("sp-snippets-sidebar-wrap");
    if (filesWrap) filesWrap.hidden = !hasCode;
    if (snipsWrap) snipsWrap.hidden = !hasCode || !(meta.snippets && meta.snippets.length);

    if (hasCode) {
      const fList = document.getElementById("sp-file-list");
      if (fList) {
        fList.innerHTML = "";
        const q = spState.fileFilter.trim().toLowerCase();
        Object.keys(proj.files)
          .filter((fname) => !q || fname.toLowerCase().includes(q))
          .forEach((fname) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "srv-ch-btn" + (fname === gData.activeFile ? " active" : "");
            const ico = fname.endsWith(".html") ? "code" : fname.endsWith(".css") ? "palette" : fname.endsWith(".js") ? "zap" : fname.endsWith(".png") ? "image" : "file";
            btn.innerHTML = `${spSvg(ico)} <span>${escSp(fname)}</span>`;
            btn.addEventListener("click", () => {
              const s = getSpacesStore(); s.guilds[gid].activeFile = fname; saveSpacesStore(s);
              spState.mode = "code"; renderSpacesWorkspace();
            });
            fList.appendChild(btn);
          });
      }

      const snips = document.getElementById("sp-snippets-list");
      if (snips) {
        snips.innerHTML = "";
        (meta.snippets || []).forEach((sn) => {
          const b = document.createElement("button");
          b.type = "button"; b.className = "btn btn-mini"; b.style.justifyContent = "flex-start";
          b.textContent = `+ ${sn.label}`;
          b.addEventListener("click", () => {
            spState.mode = "code"; renderSpacesWorkspace();
            const ed = document.getElementById("sp-code-editor"); if (!ed || ed.hidden) return;
            const pos = ed.selectionStart ?? ed.value.length;
            ed.value = ed.value.slice(0, pos) + sn.code + ed.value.slice(pos);
            ed.dispatchEvent(new Event("input")); ed.focus();
          });
          snips.appendChild(b);
        });
      }
    }

    const cfgBox = document.getElementById("sp-tabs-config");
    if (cfgBox && !cfgBox.hidden) renderTabsConfig();

    ["code", "write", "draw", "tasks", "apps", "publish"].forEach((m) => {
      const pane = document.getElementById(`sp-pane-${m}`);
      if (pane) pane.hidden = spState.mode !== m;
    });

    if (spState.mode === "code") { renderCodeEditor(); renderSnapshotsList(); runCodespacePreview(); }
    if (spState.mode === "write") renderWritePane();
    if (spState.mode === "draw") { renderDrawSwatches(); loadGuildCanvas(); }
    if (spState.mode === "tasks") renderTasksBoard();
    if (spState.mode === "apps") renderAppsAndFilesPane();
    if (spState.mode === "publish") renderPublishPane();
  }

  document.getElementById("sp-project-select")?.addEventListener("change", (e) => {
    const s = getSpacesStore(); s.guilds[s.activeGuildId].activeProjectId = e.target.value; saveSpacesStore(s); renderSpacesWorkspace();
  });
  document.getElementById("sp-file-filter")?.addEventListener("input", (e) => { spState.fileFilter = e.target.value; renderSpacesWorkspace(); });

  document.getElementById("sp-new-project-btn")?.addEventListener("click", () => {
    const { gid, meta } = getActiveGuildBundle();
    const rawName = prompt(`New project name inside ${meta.name}:`, `my-${gid}-work`);
    if (!rawName) return;
    const clean = rawName.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-") || `proj-${Date.now()}`;
    const s = getSpacesStore(), newId = "proj_" + Date.now(), filesCopy = {};
    Object.entries(meta.files).forEach(([k, v]) => { filesCopy[k] = v; });
    s.guilds[gid].projects.unshift({ id: newId, name: clean, files: filesCopy, snapshots: [], tasks: [], uploads: [], connectedApps: [] });
    s.guilds[gid].activeProjectId = newId; s.guilds[gid].activeFile = Object.keys(filesCopy)[0];
    saveSpacesStore(s); renderSpacesWorkspace();
  });

  document.getElementById("sp-rename-project-btn")?.addEventListener("click", () => {
    const { proj } = getActiveGuildBundle();
    const raw = prompt("Rename project:", proj.name); if (!raw) return;
    const clean = raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-"); if (!clean) return;
    const s = getSpacesStore(), p = s.guilds[s.activeGuildId].projects.find((x) => x.id === proj.id);
    if (p) { p.name = clean; saveSpacesStore(s); renderSpacesWorkspace(); }
  });

  document.getElementById("sp-del-project-btn")?.addEventListener("click", () => {
    const { gid, gData, proj } = getActiveGuildBundle();
    if (gData.projects.length <= 1) { alert("Each Guild needs at least 1 project."); return; }
    if (!confirm(`Delete project "${proj.name}"?`)) return;
    const s = getSpacesStore(), g = s.guilds[gid];
    g.projects = g.projects.filter((x) => x.id !== proj.id);
    g.activeProjectId = g.projects[0].id; g.activeFile = Object.keys(g.projects[0].files)[0] || "notes.md";
    saveSpacesStore(s); renderSpacesWorkspace();
  });

  document.getElementById("sp-new-file-btn")?.addEventListener("click", () => {
    const fname = prompt("New filename (e.g. utils.js, notes.md, data.json):", "notes.md"); if (!fname) return;
    const clean = fname.trim().replace(/[^\w.\-]/g, ""); if (!clean) return;
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
    if (!p) return;
    if (p.files[clean] === undefined) p.files[clean] = clean.endsWith(".json") ? "{\n  \n}" : "";
    g.activeFile = clean; saveSpacesStore(s); spState.mode = "code"; renderSpacesWorkspace();
  });

  document.getElementById("sp-import-file-input")?.addEventListener("change", (e) => {
    const f = e.target.files[0]; if (!f) return;
    const isImg = f.type.startsWith("image/");
    const reader = new FileReader();
    reader.onload = (ev) => {
      const clean = f.name.replace(/[^\w.\-]/g, "_") || "imported.txt";
      const val = isImg ? safeImgSp(ev.target.result) : String(ev.target.result || "");
      if (isImg && !val) { alert("Unsupported image format."); return; }
      const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
      if (p) { p.files[clean] = val; g.activeFile = clean; saveSpacesStore(s); spState.mode = "code"; renderSpacesWorkspace(); }
    };
    if (isImg) reader.readAsDataURL(f); else reader.readAsText(f);
    e.target.value = "";
  });

  document.getElementById("sp-rename-file-btn")?.addEventListener("click", () => {
    const { gData, proj } = getActiveGuildBundle();
    const raw = prompt("Rename file:", gData.activeFile); if (!raw) return;
    const clean = raw.trim().replace(/[^\w.\-]/g, "");
    if (!clean || clean === gData.activeFile || proj.files[clean] !== undefined) return;
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === proj.id);
    p.files[clean] = p.files[g.activeFile]; delete p.files[g.activeFile];
    g.activeFile = clean; saveSpacesStore(s); renderSpacesWorkspace();
  });

  document.getElementById("sp-dup-file-btn")?.addEventListener("click", () => {
    const { gData, proj } = getActiveGuildBundle();
    const base = gData.activeFile.replace(/(\.[^.]+)$/, "-copy$1");
    const copyName = proj.files[base] !== undefined ? `copy-${Date.now().toString().slice(-3)}-${gData.activeFile}` : base;
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === proj.id);
    p.files[copyName] = p.files[g.activeFile]; g.activeFile = copyName; saveSpacesStore(s); renderSpacesWorkspace();
  });

  document.getElementById("sp-del-file-btn")?.addEventListener("click", () => {
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
    if (!p || Object.keys(p.files).length <= 1) { alert("A project needs at least 1 file."); return; }
    if (!confirm(`Delete "${g.activeFile}"?`)) return;
    delete p.files[g.activeFile]; g.activeFile = Object.keys(p.files)[0]; saveSpacesStore(s); renderSpacesWorkspace();
  });

  document.getElementById("sp-open-server-btn")?.addEventListener("click", () => {
    const { gid } = getActiveGuildBundle();
    if (typeof window.getServersData === "function" && typeof window.openSpecificGuildServer === "function") {
      const sd = window.getServersData(), match = sd.servers.find((x) => x.guild === gid);
      if (match) window.openSpecificGuildServer(match.id); else showView("servers");
    } else showView("servers");
  });

  /* =========================================================
     MODE: APPS & FILES (Upload Any Work + Connect External Apps + Guild Tools)
     ========================================================= */
  function formatBytes(b) {
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  }

  function renderGuildToolBox(gid) {
    const box = document.getElementById("sp-guild-tool-box"); if (!box) return;
    stopMetronome();
    if (gid === "audio") {
      box.hidden = false;
      box.innerHTML = `
        <div class="sp-subbar" style="flex-wrap:wrap;">
          <strong>${spSvg("zap")} Guild Audio Tool: Metronome</strong>
          <div style="display:flex;gap:8px;align-items:center;">
            <label class="inline-prop">BPM <input type="number" id="sp-metro-bpm" min="40" max="220" value="${spState.metroBpm}" style="width:70px;padding:4px 6px;"/></label>
            <button type="button" id="sp-metro-toggle" class="btn btn-primary btn-mini">Start Beat</button>
          </div>
        </div>`;
      const bpmInp = document.getElementById("sp-metro-bpm"), togBtn = document.getElementById("sp-metro-toggle");
      togBtn?.addEventListener("click", () => {
        if (spState.metroTimer) { stopMetronome(); togBtn.textContent = "Start Beat"; return; }
        spState.metroBpm = Math.max(40, Math.min(220, parseInt(bpmInp.value, 10) || 110));
        const ac = new (window.AudioContext || window.webkitAudioContext)();
        const tick = () => {
          const o = ac.createOscillator(), g = ac.createGain();
          o.frequency.value = 880; g.gain.setValueAtTime(0.18, ac.currentTime);
          g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.06);
          o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.07);
        };
        tick();
        spState.metroTimer = setInterval(tick, Math.round(60000 / spState.metroBpm));
        togBtn.textContent = "Stop Beat";
      });
    } else if (gid === "film") {
      box.hidden = false;
      box.innerHTML = `
        <div class="sp-subbar" style="flex-wrap:wrap;">
          <strong>${spSvg("camera")} Guild Film Tool: Runtime Calc</strong>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <label class="inline-prop">Frames <input type="number" id="sp-film-frames" value="720" min="1" style="width:82px;padding:4px 6px;"/></label>
            <label class="inline-prop">FPS <select id="sp-film-fps" style="width:auto;padding:4px 6px;"><option value="24">24</option><option value="30">30</option><option value="60">60</option></select></label>
            <span id="sp-film-out" class="prop-size-chip">30.0 sec</span>
          </div>
        </div>`;
      const calc = () => {
        const f = +document.getElementById("sp-film-frames").value || 0, fps = +document.getElementById("sp-film-fps").value || 24;
        document.getElementById("sp-film-out").textContent = `${(f / fps).toFixed(1)} sec`;
      };
      document.getElementById("sp-film-frames")?.addEventListener("input", calc);
      document.getElementById("sp-film-fps")?.addEventListener("change", calc);
    } else if (gid === "arch") {
      box.hidden = false;
      box.innerHTML = `
        <div class="sp-subbar" style="flex-wrap:wrap;">
          <strong>${spSvg("ruler")} Guild Spatial Tool: Area Calc</strong>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <label class="inline-prop">W (cm) <input type="number" id="sp-arch-w" value="420" style="width:78px;padding:4px 6px;"/></label>
            <label class="inline-prop">L (cm) <input type="number" id="sp-arch-l" value="300" style="width:78px;padding:4px 6px;"/></label>
            <span id="sp-arch-out" class="prop-size-chip">12.60 m²</span>
          </div>
        </div>`;
      const calc = () => {
        const w = (+document.getElementById("sp-arch-w").value || 0) / 100, l = (+document.getElementById("sp-arch-l").value || 0) / 100;
        document.getElementById("sp-arch-out").textContent = `${(w * l).toFixed(2)} m²`;
      };
      document.getElementById("sp-arch-w")?.addEventListener("input", calc);
      document.getElementById("sp-arch-l")?.addEventListener("input", calc);
    } else {
      box.hidden = true;
      box.innerHTML = "";
    }
  }

  function renderAppsAndFilesPane() {
    const { gid, meta, proj } = getActiveGuildBundle();
    renderGuildToolBox(gid);

    // Preset External App Connectors tailored to this Guild
    const presetRow = document.getElementById("sp-app-presets-row");
    if (presetRow) {
      presetRow.innerHTML = "";
      (meta.appPresets || []).forEach((pr) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "pick-chip";
        b.textContent = `+ ${pr.name}`;
        b.addEventListener("click", () => {
          document.getElementById("sp-conn-name").value = pr.name;
          document.getElementById("sp-conn-url").value = pr.url;
          document.getElementById("sp-conn-note").value = pr.note;
          document.getElementById("sp-conn-url").focus();
        });
        presetRow.appendChild(b);
      });
    }

    // Connected Apps list
    const appsList = document.getElementById("sp-connected-apps-list");
    if (appsList) {
      const apps = proj.connectedApps || [];
      appsList.innerHTML = apps.length ? "" : `<div class="muted small">No external apps connected yet. Pick a preset above or paste any link.</div>`;
      apps.forEach((ap) => {
        const safe = safeUrlSp(ap.url);
        const card = document.createElement("div"); card.className = "hub-card";
        card.innerHTML = `
          <div class="hub-card-top"><strong>${escSp(ap.name)}</strong><span class="official-badge">Connected</span></div>
          ${ap.note ? `<p class="muted small">${escSp(ap.note)}</p>` : ""}
        `;
        const row = document.createElement("div"); row.className = "btn-row";
        if (safe) {
          const open = document.createElement("a");
          open.className = "btn btn-primary btn-mini"; open.href = safe; open.target = "_blank"; open.rel = "noopener noreferrer";
          open.textContent = "Open App";
          row.appendChild(open);
        }
        const del = document.createElement("button"); del.type = "button"; del.className = "btn btn-mini btn-danger-mini";
        del.innerHTML = spSvg("trash");
        del.addEventListener("click", () => {
          const s = getSpacesStore(), p = s.guilds[gid].projects.find((x) => x.id === proj.id);
          if (p) { p.connectedApps = p.connectedApps.filter((x) => x.id !== ap.id); saveSpacesStore(s); renderAppsAndFilesPane(); }
        });
        row.appendChild(del); card.appendChild(row); appsList.appendChild(card);
      });
    }

    // Uploaded Work Files list
    const upList = document.getElementById("sp-uploaded-files-list");
    if (upList) {
      const uploads = proj.uploads || [];
      upList.innerHTML = uploads.length ? "" : `<div class="muted small">Upload images, audio demos, short clips, docs, or track metadata for large files.</div>`;
      uploads.forEach((f) => {
        const card = document.createElement("div"); card.className = "hub-card";
        let preview = "";
        if (f.kind === "image") { const s = safeImgSp(f.dataUrl); if (s) preview = `<img class="sp-media-preview" src="${escSp(s)}" alt="${escSp(f.name)}"/>`; }
        else if (f.kind === "audio") { const s = safeMediaDataUrl(f.dataUrl, "audio"); if (s) preview = `<audio controls class="sp-media-audio" src="${escSp(s)}"></audio>`; }
        else if (f.kind === "video") { const s = safeMediaDataUrl(f.dataUrl, "video"); if (s) preview = `<video controls class="sp-media-preview" src="${escSp(s)}"></video>`; }
        else if (f.kind === "text" && f.textPreview) { preview = `<div class="tool-out-box" style="max-height:90px;">${escSp(f.textPreview)}</div>`; }

        card.innerHTML = `
          <div class="hub-card-top"><strong>${escSp(f.name)}</strong><span class="official-badge">${escSp(formatBytes(f.size || 0))}</span></div>
          ${preview}
          ${f.note ? `<small class="muted">${escSp(f.note)}</small>` : ""}
        `;
        const row = document.createElement("div"); row.className = "btn-row";
        if (f.kind === "image" && f.dataUrl) {
          const refBtn = document.createElement("button"); refBtn.type = "button"; refBtn.className = "btn btn-mini";
          refBtn.textContent = "Use as Draw Ref";
          refBtn.addEventListener("click", () => {
            const s = getSpacesStore(), g = s.guilds[gid];
            g.bgRefDataUrl = safeImgSp(f.dataUrl);
            if (!g.enabledModes.includes("draw")) g.enabledModes.splice(g.enabledModes.indexOf("publish"), 0, "draw");
            saveSpacesStore(s); spState.mode = "draw"; renderSpacesWorkspace();
          });
          row.appendChild(refBtn);
        }
        if (f.dataUrl) {
          const dl = document.createElement("a"); dl.className = "btn btn-mini"; dl.href = f.dataUrl; dl.download = f.name;
          dl.innerHTML = `${spSvg("download")} Download`; row.appendChild(dl);
        }
        const del = document.createElement("button"); del.type = "button"; del.className = "btn btn-mini btn-danger-mini";
        del.innerHTML = spSvg("trash");
        del.addEventListener("click", () => {
          const s = getSpacesStore(), p = s.guilds[gid].projects.find((x) => x.id === proj.id);
          if (p) { p.uploads = p.uploads.filter((x) => x.id !== f.id); saveSpacesStore(s); renderAppsAndFilesPane(); }
        });
        row.appendChild(del); card.appendChild(row); upList.appendChild(card);
      });
    }
  }

  document.getElementById("sp-connect-app-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("sp-conn-name").value.trim();
    const rawUrl = document.getElementById("sp-conn-url").value.trim();
    const note = document.getElementById("sp-conn-note").value.trim();
    const url = safeUrlSp(rawUrl);
    if (!name || !url) { alert("Enter an app name and valid https:// or http:// URL."); return; }
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
    if (p) {
      p.connectedApps.unshift({ id: "ca_" + Date.now(), name, url, note });
      saveSpacesStore(s); e.target.reset(); renderAppsAndFilesPane();
    }
  });

  function handleWorkFileUpload(file) {
    if (!file) return;
    const isTooBig = file.size > MAX_INLINE_BYTES;
    const mime = file.type || "";
    const kind = mime.startsWith("image/") ? "image" : mime.startsWith("audio/") ? "audio" : mime.startsWith("video/") ? "video" : (mime.startsWith("text/") || /\.(md|txt|json|csv|js|css|html)$/i.test(file.name)) ? "text" : "other";
    const pushEntry = (dataUrl, textPreview, note) => {
      const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
      if (!p) return;
      p.uploads.unshift({ id: "up_" + Date.now(), name: file.name, size: file.size, kind, dataUrl, textPreview, note });
      try { saveSpacesStore(s); } catch { alert("Browser storage is full. Link large files via Connect App (e.g. Drive / Figma / Frame.io)."); return; }
      renderAppsAndFilesPane();
    };
    if (isTooBig || kind === "other") {
      pushEntry("", "", isTooBig ? "File > 2 MB — metadata saved. Connect a Drive/Frame.io/GitHub link above for full cloud access." : "Binary file logged — use Connect App for cloud editing.");
      return;
    }
    const r = new FileReader();
    if (kind === "text") {
      r.onload = (ev) => pushEntry("", String(ev.target.result || "").slice(0, 500), "");
      r.readAsText(file);
    } else {
      r.onload = (ev) => {
        const res = String(ev.target.result || "");
        const ok = kind === "image" ? safeImgSp(res) : safeMediaDataUrl(res, kind);
        pushEntry(ok, "", ok ? "" : "Preview unavailable for this codec.");
      };
      r.readAsDataURL(file);
    }
  }

  document.getElementById("sp-upload-work-input")?.addEventListener("change", (e) => {
    Array.from(e.target.files || []).forEach(handleWorkFileUpload);
    e.target.value = "";
  });
  const dropZone = document.getElementById("sp-work-dropzone");
  dropZone?.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("dragging"); });
  dropZone?.addEventListener("dragleave", () => dropZone.classList.remove("dragging"));
  dropZone?.addEventListener("drop", (e) => {
    e.preventDefault(); dropZone.classList.remove("dragging");
    Array.from(e.dataTransfer?.files || []).forEach(handleWorkFileUpload);
  });

  /* =========================================================
     MODE: CODE EDITOR, SNAPSHOTS & TERMINAL
     ========================================================= */
  const codeEditor = document.getElementById("sp-code-editor");
  const lineNums = document.getElementById("sp-line-nums");

  function updateLineNumbers() {
    if (!codeEditor || !lineNums) return;
    lineNums.textContent = Array.from({ length: Math.max(1, codeEditor.value.split("\n").length) }, (_, i) => i + 1).join("\n");
  }
  function renderCodeEditor() {
    const { gData, proj } = getActiveGuildBundle();
    const fname = gData.activeFile, content = proj.files[fname] ?? "";
    const fnEl = document.getElementById("sp-active-filename"); if (fnEl) fnEl.textContent = `${proj.name} / ${fname}`;
    const isImg = typeof content === "string" && content.startsWith("data:image/");
    codeEditor.hidden = isImg; lineNums.hidden = isImg;
    const imgPrev = document.getElementById("sp-file-img-preview");
    if (isImg) { const safe = safeImgSp(content); if (safe) { imgPrev.src = safe; imgPrev.hidden = false; } else imgPrev.hidden = true; }
    else { imgPrev.hidden = true; codeEditor.value = content; updateLineNumbers(); }
  }
  function renderSnapshotsList() {
    const sel = document.getElementById("sp-snapshot-select"); if (!sel) return;
    const snaps = getActiveGuildBundle().proj.snapshots || [];
    sel.innerHTML = snaps.length ? snaps.map((sn) => `<option value="${escSp(sn.id)}">${escSp(sn.label)} (${escSp(sn.time)})</option>`).join("") : `<option value="">No snapshots yet</option>`;
  }
  function saveSnapshot(labelInput) {
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId); if (!p) return;
    if (!Array.isArray(p.snapshots)) p.snapshots = [];
    const label = (labelInput || "").trim() || `v${p.snapshots.length + 1}`;
    p.snapshots.unshift({ id: "sn_" + Date.now(), label, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), files: JSON.parse(JSON.stringify(p.files)) });
    p.snapshots = p.snapshots.slice(0, 10); saveSpacesStore(s); renderSnapshotsList(); appendTermLine(`Saved snapshot "${label}"`, "sys");
  }
  document.getElementById("sp-save-snap-btn")?.addEventListener("click", () => { const lbl = prompt("Snapshot label:", ""); if (lbl !== null) saveSnapshot(lbl); });
  document.getElementById("sp-restore-snap-btn")?.addEventListener("click", () => {
    const id = document.getElementById("sp-snapshot-select")?.value; if (!id) return;
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
    const snap = (p?.snapshots || []).find((x) => x.id === id);
    if (!snap || !confirm(`Restore to "${snap.label}"?`)) return;
    p.files = JSON.parse(JSON.stringify(snap.files)); g.activeFile = Object.keys(p.files)[0] || "index.html";
    saveSpacesStore(s); renderSpacesWorkspace();
  });
  document.getElementById("sp-format-btn")?.addEventListener("click", () => {
    const { gData } = getActiveGuildBundle(); if (!codeEditor || codeEditor.hidden) return;
    if (gData.activeFile.endsWith(".json")) {
      try { codeEditor.value = JSON.stringify(JSON.parse(codeEditor.value), null, 2); } catch (e) { appendTermLine("JSON Error: " + e.message, "err"); return; }
    } else {
      let indent = 0;
      codeEditor.value = codeEditor.value.split("\n").map((raw) => {
        const line = raw.trim();
        if (line.startsWith("}") || line.startsWith("</")) indent = Math.max(0, indent - 1);
        const out = "  ".repeat(indent) + line;
        if (line.endsWith("{") || (/^<(div|body|head|html|section|article|main|aside|form|script|style)/i.test(line) && !line.includes("</"))) indent++;
        return out;
      }).join("\n");
    }
    codeEditor.dispatchEvent(new Event("input"));
  });
  document.getElementById("sp-find-toggle-btn")?.addEventListener("click", () => { const bar = document.getElementById("sp-find-bar"); if (bar) { bar.hidden = !bar.hidden; if (!bar.hidden) document.getElementById("sp-find-inp")?.focus(); } });
  document.getElementById("sp-find-next-btn")?.addEventListener("click", () => {
    const q = document.getElementById("sp-find-inp")?.value || ""; if (!q || !codeEditor) return;
    const idx = codeEditor.value.toLowerCase().indexOf(q.toLowerCase(), spState.findCursor);
    const pos = idx >= 0 ? idx : codeEditor.value.toLowerCase().indexOf(q.toLowerCase(), 0);
    if (pos >= 0) { codeEditor.focus(); codeEditor.setSelectionRange(pos, pos + q.length); spState.findCursor = pos + q.length; }
  });
  document.getElementById("sp-replace-all-btn")?.addEventListener("click", () => {
    const q = document.getElementById("sp-find-inp")?.value || "", rep = document.getElementById("sp-replace-inp")?.value ?? "";
    if (!q || !codeEditor) return;
    codeEditor.value = codeEditor.value.split(q).join(rep); codeEditor.dispatchEvent(new Event("input"));
  });

  let _codeSaveTimer = null, _autoRunTimer = null;
  codeEditor?.addEventListener("input", () => {
    updateLineNumbers(); document.getElementById("sp-save-status").textContent = "Saving...";
    clearTimeout(_codeSaveTimer);
    _codeSaveTimer = setTimeout(() => {
      const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
      if (p && !String(p.files[g.activeFile] || "").startsWith("data:image/")) { p.files[g.activeFile] = codeEditor.value; saveSpacesStore(s); document.getElementById("sp-save-status").textContent = "Saved"; }
    }, 220);
    if (spState.autoRun) { clearTimeout(_autoRunTimer); _autoRunTimer = setTimeout(runCodespacePreview, 550); }
  });
  codeEditor?.addEventListener("scroll", () => { lineNums.scrollTop = codeEditor.scrollTop; });
  codeEditor?.addEventListener("keydown", (e) => {
    if (e.key === "Tab") { e.preventDefault(); const st = codeEditor.selectionStart, en = codeEditor.selectionEnd; codeEditor.value = codeEditor.value.slice(0, st) + "  " + codeEditor.value.slice(en); codeEditor.selectionStart = codeEditor.selectionEnd = st + 2; codeEditor.dispatchEvent(new Event("input")); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId); if (p) { p.files[g.activeFile] = codeEditor.value; saveSpacesStore(s); } document.getElementById("sp-save-status").textContent = "Saved"; runCodespacePreview(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") { e.preventDefault(); const bar = document.getElementById("sp-find-bar"); if (bar) { bar.hidden = false; document.getElementById("sp-find-inp")?.focus(); } }
  });
  document.getElementById("sp-autorun-chk")?.addEventListener("change", (e) => { spState.autoRun = e.target.checked; });
  document.querySelectorAll("[data-sp-vp]").forEach((btn) => {
    btn.addEventListener("click", () => {
      spState.viewport = btn.dataset.spVp;
      document.querySelectorAll("[data-sp-vp]").forEach((b) => b.classList.toggle("active", b === btn));
      const frame = document.getElementById("sp-preview-frame"); if (!frame) return;
      frame.style.width = spState.viewport === "phone" ? "375px" : spState.viewport === "tablet" ? "640px" : "100%";
      frame.style.margin = spState.viewport === "desktop" ? "0" : "0 auto";
    });
  });

  function appendTermLine(text, kind = "info") {
    const out = document.getElementById("sp-terminal-out"); if (!out) return;
    const div = document.createElement("div"); div.className = "sp-term-line " + kind; div.textContent = text;
    out.appendChild(div); out.scrollTop = out.scrollHeight;
  }
  function buildCombinedHtml(proj) {
    let html = proj.files["index.html"] || `<!DOCTYPE html><html><body style="font-family:sans-serif;color:#fff;background:#0b0b0d;padding:20px;"><h3>${escSp(proj.name)}</h3></body></html>`;
    const css = proj.files["style.css"] || "", js = proj.files["app.js"] || "";
    Object.entries(proj.files).forEach(([fn, val]) => { if (typeof val === "string" && val.startsWith("data:image/")) { const s = safeImgSp(val); if (s) html = html.split(fn).join(s); } });
    const bridge = `<script>(function(){const s=(k,a)=>{try{parent.postMessage({source:"stickore-codespace",kind:k,text:Array.from(a).map(x=>typeof x==="object"?JSON.stringify(x):String(x)).join(" ")},"*");}catch{}};const l=console.log,w=console.warn,e=console.error;console.log=function(){s("log",arguments);l.apply(console,arguments);};console.warn=function(){s("warn",arguments);w.apply(console,arguments);};console.error=function(){s("err",arguments);e.apply(console,arguments);};addEventListener("error",ev=>s("err",[ev.message]));})();<\/script>`;
    html = html.replace(/<link[^>]*href=["']style\.css["'][^>]*>/gi, `<style>${css}</style>`);
    html = html.replace(/<script[^>]*src=["']app\.js["'][^>]*><\/script>/gi, `<script>${js}<\/script>`);
    if (!html.includes(css) && css) html = html.replace("</head>", `<style>${css}</style></head>`);
    if (!html.includes(js) && js) html = html.replace("</body>", `<script>${js}<\/script></body>`);
    return html.includes("<head>") ? html.replace("<head>", "<head>" + bridge) : bridge + html;
  }
  function runCodespacePreview() {
    const { meta, proj } = getActiveGuildBundle(), frame = document.getElementById("sp-preview-frame"); if (!frame) return;
    frame.srcdoc = buildCombinedHtml(proj); appendTermLine(`Running [${meta.name}] ${proj.name}...`, "sys");
  }
  window.addEventListener("message", (ev) => {
    const frame = document.getElementById("sp-preview-frame");
    if (!frame || ev.source !== frame.contentWindow || ev.data?.source !== "stickore-codespace") return;
    appendTermLine((ev.data.kind === "err" ? "ERR " : ev.data.kind === "warn" ? "WARN " : "> ") + ev.data.text, ev.data.kind);
  });
  document.getElementById("sp-run-btn")?.addEventListener("click", runCodespacePreview);
  document.getElementById("sp-clear-term-btn")?.addEventListener("click", () => { document.getElementById("sp-terminal-out").innerHTML = ""; });
  const termInput = document.getElementById("sp-terminal-input");
  termInput?.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" && spState.termHistory.length) { e.preventDefault(); spState.termHistIdx = Math.min(spState.termHistory.length - 1, spState.termHistIdx + 1); termInput.value = spState.termHistory[spState.termHistIdx] || ""; }
    else if (e.key === "ArrowDown") { e.preventDefault(); spState.termHistIdx = Math.max(-1, spState.termHistIdx - 1); termInput.value = spState.termHistIdx >= 0 ? spState.termHistory[spState.termHistIdx] : ""; }
  });
  document.getElementById("sp-terminal-form")?.addEventListener("submit", (e) => {
    e.preventDefault(); const raw = termInput.value.trim(); if (!raw) return;
    spState.termHistory.unshift(raw); spState.termHistIdx = -1; termInput.value = "";
    appendTermLine(`$ ${raw}`, "cmd");
    const [cmd, ...args] = raw.split(/\s+/), { meta, gData, proj } = getActiveGuildBundle();
    if (cmd === "help") appendTermLine("help | ls | run | cat <f> | touch <f> | rm <f> | mv <a> <b> | grep <txt> | wc <f> | snapshot [name] | snapshots | date | guild | export | clear", "sys");
    else if (cmd === "ls") appendTermLine(Object.keys(proj.files).join("   "), "log");
    else if (cmd === "run") runCodespacePreview();
    else if (cmd === "date") appendTermLine(new Date().toString(), "log");
    else if (cmd === "clear") document.getElementById("sp-terminal-out").innerHTML = "";
    else if (cmd === "guild") appendTermLine(`${meta.name} | Project: ${proj.name}`, "sys");
    else if (cmd === "cat") appendTermLine(proj.files[args[0]] !== undefined ? String(proj.files[args[0]]).slice(0, 800) : `Not found: ${args[0]}`, "log");
    else if (cmd === "wc") { const v = proj.files[args[0]]; appendTermLine(v === undefined ? `Not found: ${args[0]}` : `${String(v).split("\n").length} lines, ${String(v).split(/\s+/).filter(Boolean).length} words`, "log"); }
    else if (cmd === "grep" && args[0]) { const q = args.join(" ").toLowerCase(), hits = []; Object.entries(proj.files).forEach(([fn, v]) => { if (!String(v).startsWith("data:image/")) String(v).split("\n").forEach((ln, i) => { if (ln.toLowerCase().includes(q)) hits.push(`${fn}:${i + 1} ${ln.trim()}`); }); }); appendTermLine(hits.length ? hits.slice(0, 12).join("\n") : "No matches.", "log"); }
    else if (cmd === "touch" && args[0]) { const s = getSpacesStore(), fn = args[0].replace(/[^\w.\-]/g, ""), p = s.guilds[s.activeGuildId].projects.find((x) => x.id === gData.activeProjectId); if (p && fn) { p.files[fn] = p.files[fn] ?? ""; s.guilds[s.activeGuildId].activeFile = fn; saveSpacesStore(s); renderSpacesWorkspace(); appendTermLine(`Created ${fn}`, "sys"); } }
    else if (cmd === "rm" && args[0]) { const s = getSpacesStore(), p = s.guilds[s.activeGuildId].projects.find((x) => x.id === gData.activeProjectId); if (p && p.files[args[0]] !== undefined && Object.keys(p.files).length > 1) { delete p.files[args[0]]; saveSpacesStore(s); renderSpacesWorkspace(); appendTermLine(`Removed ${args[0]}`, "sys"); } }
    else if (cmd === "mv" && args[0] && args[1]) { const s = getSpacesStore(), fn = args[1].replace(/[^\w.\-]/g, ""), p = s.guilds[s.activeGuildId].projects.find((x) => x.id === gData.activeProjectId); if (p && p.files[args[0]] !== undefined && fn) { p.files[fn] = p.files[args[0]]; delete p.files[args[0]]; s.guilds[s.activeGuildId].activeFile = fn; saveSpacesStore(s); renderSpacesWorkspace(); appendTermLine(`Renamed ${args[0]} -> ${fn}`, "sys"); } }
    else if (cmd === "snapshot") saveSnapshot(args.join(" "));
    else if (cmd === "snapshots") appendTermLine((proj.snapshots || []).map((sn) => `${sn.label} (${sn.time})`).join(" | ") || "No snapshots.", "log");
    else if (cmd === "export") exportProjectBundle();
    else appendTermLine(`Unknown: ${cmd}. Type 'help'.`, "warn");
  });

  /* =========================================================
     MODE: WRITE (MULTI-DOC NOTEBOOK)
     ========================================================= */
  function renderWritePane() {
    const { gData, doc } = getActiveGuildBundle();
    const dSel = document.getElementById("sp-doc-select");
    if (dSel) { dSel.innerHTML = gData.docs.map((d) => `<option value="${escSp(d.id)}">${escSp(d.title || "Untitled")}</option>`).join(""); dSel.value = doc.id; }
    document.getElementById("sp-doc-title").value = doc.title || "";
    document.getElementById("sp-doc-editor").value = doc.body || "";
    const split = document.getElementById("sp-write-split"), ed = document.getElementById("sp-doc-editor"), prev = document.getElementById("sp-doc-preview");
    if (split && ed && prev) {
      ed.hidden = spState.writeLayout === "preview"; prev.hidden = spState.writeLayout === "edit";
      split.style.gridTemplateColumns = spState.writeLayout === "split" ? "minmax(0,1fr) minmax(0,1fr)" : "minmax(0,1fr)";
    }
    updateDocPreview();
  }
  function updateDocPreview() {
    const text = document.getElementById("sp-doc-editor").value, words = text.trim() ? text.trim().split(/\s+/).length : 0, paras = text.trim() ? text.trim().split(/\n\s*\n/).length : 0;
    document.getElementById("sp-doc-stats").textContent = `${words} words • ${text.length} chars • ${paras} paragraphs • ${Math.max(1, Math.ceil(words / 180))} min read`;
    document.getElementById("sp-doc-preview").innerHTML = escSp(text)
      .replace(/^### (.*)$/gm, "<h3>$1</h3>").replace(/^## (.*)$/gm, "<h2>$1</h2>").replace(/^# (.*)$/gm, "<h1>$1</h1>")
      .replace(/^&gt; (.*)$/gm, '<blockquote style="border-left:3px solid rgba(255,255,255,0.28);padding-left:10px;color:#cbd5e1;margin:6px 0;">$1</blockquote>')
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>").replace(/\*(.*?)\*/g, "<em>$1</em>").replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, lbl, u) => { const s = safeUrlSp(u); return s ? `<a href="${escSp(s)}" target="_blank" rel="noopener noreferrer" style="color:#93c5fd;">${lbl}</a>` : lbl; })
      .replace(/^- \[ \] (.*)$/gm, "[ ] $1").replace(/^- \[x\] (.*)$/gm, "[x] $1").replace(/^- (.*)$/gm, "• $1");
  }
  document.getElementById("sp-doc-select")?.addEventListener("change", (e) => { const s = getSpacesStore(); s.guilds[s.activeGuildId].activeDocId = e.target.value; saveSpacesStore(s); renderWritePane(); });
  document.getElementById("sp-new-doc-btn")?.addEventListener("click", () => { const t = prompt("New document title:", "Untitled Note"); if (!t) return; const s = getSpacesStore(), g = s.guilds[s.activeGuildId], did = "doc_" + Date.now(); g.docs.unshift({ id: did, title: t.trim(), body: `# ${t.trim()}\n\n` }); g.activeDocId = did; saveSpacesStore(s); renderWritePane(); });
  document.getElementById("sp-del-doc-btn")?.addEventListener("click", () => { const s = getSpacesStore(), g = s.guilds[s.activeGuildId]; if (g.docs.length <= 1 || !confirm("Delete this document?")) return; g.docs = g.docs.filter((d) => d.id !== g.activeDocId); g.activeDocId = g.docs[0].id; saveSpacesStore(s); renderWritePane(); });
  document.querySelectorAll("[data-sp-wlayout]").forEach((btn) => btn.addEventListener("click", () => { spState.writeLayout = btn.dataset.spWlayout; document.querySelectorAll("[data-sp-wlayout]").forEach((b) => b.classList.toggle("active", b === btn)); renderWritePane(); }));
  document.getElementById("sp-doc-title")?.addEventListener("input", (e) => { const s = getSpacesStore(), g = s.guilds[s.activeGuildId], d = g.docs.find((x) => x.id === g.activeDocId); if (d) { d.title = e.target.value; saveSpacesStore(s); } });
  document.getElementById("sp-doc-editor")?.addEventListener("input", (e) => { const s = getSpacesStore(), g = s.guilds[s.activeGuildId], d = g.docs.find((x) => x.id === g.activeDocId); if (d) { d.body = e.target.value; saveSpacesStore(s); } updateDocPreview(); });
  document.querySelectorAll("[data-md-fmt]").forEach((b) => b.addEventListener("click", () => { const ed = document.getElementById("sp-doc-editor"), map = { h1:"\n# Heading\n", h2:"\n## Section\n", bold:"**bold**", italic:"*italic*", quote:"\n> Quote\n", code:"\n```\n// code\n```\n", check:"\n- [ ] Task", table:"\n| A | B |\n| --- | --- |\n| 1 | 2 |\n" }, pos = ed.selectionStart; ed.value = ed.value.slice(0, pos) + (map[b.dataset.mdFmt] || "") + ed.value.slice(ed.selectionEnd); ed.dispatchEvent(new Event("input")); ed.focus(); }));
  document.getElementById("sp-doc-template-btn")?.addEventListener("click", () => { const { meta } = getActiveGuildBundle(); if (!confirm(`Replace with ${meta.name} template?`)) return; const s = getSpacesStore(), g = s.guilds[s.activeGuildId], d = g.docs.find((x) => x.id === g.activeDocId); if (d) { d.title = meta.docTitle; d.body = meta.docTemplate; saveSpacesStore(s); renderWritePane(); } });
  document.getElementById("sp-doc-save-file-btn")?.addEventListener("click", () => { const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId), d = g.docs.find((x) => x.id === g.activeDocId); if (!p || !d) return; p.files["README.md"] = `# ${d.title}\n\n${d.body}`; g.activeFile = "README.md"; saveSpacesStore(s); alert("Saved to README.md."); });
  document.getElementById("sp-doc-dl-btn")?.addEventListener("click", () => { const { doc } = getActiveGuildBundle(), a = document.createElement("a"); a.href = "data:text/markdown;charset=utf-8," + encodeURIComponent(`# ${doc.title}\n\n${doc.body}`); a.download = `${(doc.title || "doc").toLowerCase().replace(/\s+/g, "-")}.md`; a.click(); });

  /* =========================================================
     MODE: DRAW & WHITEBOARD
     ========================================================= */
  const drawCanvas = document.getElementById("sp-draw-canvas"), drawCtx = drawCanvas ? drawCanvas.getContext("2d") : null;
  function renderDrawSwatches() {
    const wrap = document.getElementById("sp-draw-swatches"); if (!wrap) return; wrap.innerHTML = "";
    SWATCHES.forEach((hex) => { const sw = document.createElement("button"); sw.type = "button"; sw.className = "sp-swatch"; sw.style.background = hex; sw.addEventListener("click", () => { document.getElementById("sp-draw-color").value = hex; }); wrap.appendChild(sw); });
  }
  function drawGuildGridBackdrop(ctx, mode, refUrl = "") {
    const w = ctx.canvas.width, h = ctx.canvas.height; ctx.save();
    if (mode === "blueprint") { ctx.fillStyle = "#082038"; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = "rgba(56,189,248,0.16)"; for (let x = 0; x <= w; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); } for (let y = 0; y <= h; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); } }
    else if (mode === "storyboard") { ctx.fillStyle = "#111115"; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = "rgba(248,113,113,0.45)"; ctx.lineWidth = 2; for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) { const fx = 28 + c * 286, fy = 75 + r * 200; ctx.strokeRect(fx, fy, 250, 142); ctx.fillStyle = "rgba(248,113,113,0.65)"; ctx.font = "bold 11px system-ui"; ctx.fillText(`FRAME ${r * 3 + c + 1} (16:9)`, fx, fy - 7); } }
    else if (mode === "pixel") { ctx.fillStyle = "#121218"; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = "rgba(255,255,255,0.08)"; for (let x = 0; x <= w; x += 20) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); } for (let y = 0; y <= h; y += 20) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); } }
    else if (mode === "light") { ctx.fillStyle = "#f8fafc"; ctx.fillRect(0, 0, w, h); ctx.fillStyle = "rgba(15,23,42,0.14)"; for (let x = 20; x < w; x += 24) for (let y = 20; y < h; y += 24) ctx.fillRect(x, y, 2, 2); }
    else { ctx.fillStyle = "#0b0d14"; ctx.fillRect(0, 0, w, h); if (mode === "dot") { ctx.fillStyle = "rgba(255,255,255,0.14)"; for (let x = 20; x < w; x += 24) for (let y = 20; y < h; y += 24) ctx.fillRect(x, y, 2, 2); } }
    ctx.restore();
    const safe = safeImgSp(refUrl); if (safe) { const ref = new Image(); ref.onload = () => { ctx.save(); ctx.globalAlpha = 0.35; ctx.drawImage(ref, 0, 0, w, h); ctx.restore(); }; ref.src = safe; }
  }
  function loadGuildCanvas() {
    if (!drawCtx) return; const { gData } = getActiveGuildBundle();
    document.getElementById("sp-draw-grid").value = gData.gridMode || "dot";
    drawGuildGridBackdrop(drawCtx, gData.gridMode || "dot", gData.bgRefDataUrl);
    const safe = safeImgSp(gData.drawingDataUrl);
    if (safe) { const im = new Image(); im.onload = () => drawCtx.drawImage(im, 0, 0, drawCanvas.width, drawCanvas.height); im.src = safe; }
  }
  function saveGuildCanvasData() { if (!drawCanvas) return; const s = getSpacesStore(); s.guilds[s.activeGuildId].drawingDataUrl = drawCanvas.toDataURL("image/png"); saveSpacesStore(s); }
  function pushDrawUndo() { if (!drawCanvas) return; spState.undoStack.push(drawCanvas.toDataURL("image/png")); if (spState.undoStack.length > 20) spState.undoStack.shift(); spState.redoStack = []; }
  function getDrawCoords(e) { const r = drawCanvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) * drawCanvas.width) / r.width, y: ((e.clientY - r.top) * drawCanvas.height) / r.height }; }
  document.querySelectorAll("[data-draw-tool]").forEach((b) => b.addEventListener("click", () => { spState.drawTool = b.dataset.drawTool; document.querySelectorAll("[data-draw-tool]").forEach((x) => x.classList.toggle("active", x === b)); }));
  document.getElementById("sp-draw-sym-btn")?.addEventListener("click", (e) => { spState.symmetry = !spState.symmetry; e.currentTarget.classList.toggle("active", spState.symmetry); });
  document.getElementById("sp-draw-size")?.addEventListener("input", (e) => { document.getElementById("sp-draw-size-val").textContent = e.target.value; });
  document.getElementById("sp-draw-grid")?.addEventListener("change", (e) => { const s = getSpacesStore(); s.guilds[s.activeGuildId].gridMode = e.target.value; saveSpacesStore(s); loadGuildCanvas(); });
  document.getElementById("sp-draw-ref-input")?.addEventListener("change", (e) => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = (ev) => { const s = safeImgSp(ev.target.result); if (!s) return; const st = getSpacesStore(); st.guilds[st.activeGuildId].bgRefDataUrl = s; saveSpacesStore(st); loadGuildCanvas(); }; r.readAsDataURL(f); });
  function drawSeg(p1, p2, col, sz, t) {
    const app = (a, b) => { drawCtx.save(); drawCtx.lineCap = "round"; drawCtx.lineJoin = "round"; drawCtx.globalAlpha = t === "highlighter" ? 0.25 : 1; drawCtx.lineWidth = t === "eraser" ? sz * 3 : t === "highlighter" ? sz * 4 : sz; drawCtx.strokeStyle = t === "eraser" ? "#0b0d14" : col; drawCtx.beginPath(); drawCtx.moveTo(a.x, a.y); drawCtx.lineTo(b.x, b.y); drawCtx.stroke(); drawCtx.restore(); };
    app(p1, p2); if (spState.symmetry && t !== "eraser") app({ x: drawCanvas.width - p1.x, y: p1.y }, { x: drawCanvas.width - p2.x, y: p2.y });
  }
  function drawArrow(ctx, p1, p2, col, sz) {
    const hd = Math.max(10, sz * 3), a = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = sz; ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p2.x, p2.y); ctx.lineTo(p2.x - hd * Math.cos(a - Math.PI / 6), p2.y - hd * Math.sin(a - Math.PI / 6)); ctx.lineTo(p2.x - hd * Math.cos(a + Math.PI / 6), p2.y - hd * Math.sin(a + Math.PI / 6)); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  drawCanvas?.addEventListener("pointerdown", (e) => {
    const pt = getDrawCoords(e); pushDrawUndo();
    const col = document.getElementById("sp-draw-color").value, sz = parseInt(document.getElementById("sp-draw-size").value, 10) || 4;
    if (spState.drawTool === "text") { const txt = document.getElementById("sp-draw-text-inp").value.trim() || prompt("Stamp label:", "Note") || ""; if (txt) { drawCtx.save(); drawCtx.fillStyle = col; drawCtx.font = `bold ${Math.max(14, sz * 3)}px system-ui`; drawCtx.fillText(txt, pt.x, pt.y); drawCtx.restore(); saveGuildCanvasData(); } return; }
    spState.drawing = true; spState.startPt = pt;
    if (!["pen", "eraser", "highlighter"].includes(spState.drawTool)) spState.snapshotImage = drawCtx.getImageData(0, 0, drawCanvas.width, drawCanvas.height);
  });
  drawCanvas?.addEventListener("pointermove", (e) => {
    if (!spState.drawing) return;
    const pt = getDrawCoords(e), col = document.getElementById("sp-draw-color").value, sz = parseInt(document.getElementById("sp-draw-size").value, 10) || 4;
    if (["pen", "eraser", "highlighter"].includes(spState.drawTool)) { drawSeg(spState.startPt, pt, col, sz, spState.drawTool); spState.startPt = pt; return; }
    if (spState.snapshotImage) drawCtx.putImageData(spState.snapshotImage, 0, 0);
    drawCtx.save(); drawCtx.strokeStyle = col; drawCtx.lineWidth = sz;
    if (spState.drawTool === "line") { drawCtx.beginPath(); drawCtx.moveTo(spState.startPt.x, spState.startPt.y); drawCtx.lineTo(pt.x, pt.y); drawCtx.stroke(); }
    else if (spState.drawTool === "arrow") drawArrow(drawCtx, spState.startPt, pt, col, sz);
    else if (spState.drawTool === "rect") drawCtx.strokeRect(spState.startPt.x, spState.startPt.y, pt.x - spState.startPt.x, pt.y - spState.startPt.y);
    else if (spState.drawTool === "circle") { drawCtx.beginPath(); drawCtx.arc(spState.startPt.x, spState.startPt.y, Math.hypot(pt.x - spState.startPt.x, pt.y - spState.startPt.y), 0, Math.PI * 2); drawCtx.stroke(); }
    drawCtx.restore();
  });
  drawCanvas?.addEventListener("pointerup", () => { if (!spState.drawing) return; spState.drawing = false; spState.snapshotImage = null; saveGuildCanvasData(); });
  document.getElementById("sp-draw-undo-btn")?.addEventListener("click", () => { const prev = spState.undoStack.pop(); if (!prev || !drawCtx) return; spState.redoStack.push(drawCanvas.toDataURL("image/png")); const im = new Image(); im.onload = () => { drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height); drawCtx.drawImage(im, 0, 0); saveGuildCanvasData(); }; im.src = prev; });
  document.getElementById("sp-draw-redo-btn")?.addEventListener("click", () => { const next = spState.redoStack.pop(); if (!next || !drawCtx) return; spState.undoStack.push(drawCanvas.toDataURL("image/png")); const im = new Image(); im.onload = () => { drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height); drawCtx.drawImage(im, 0, 0); saveGuildCanvasData(); }; im.src = next; });
  document.getElementById("sp-draw-clear-btn")?.addEventListener("click", () => { const s = getSpacesStore(), g = s.guilds[s.activeGuildId]; pushDrawUndo(); g.drawingDataUrl = ""; g.bgRefDataUrl = ""; saveSpacesStore(s); drawGuildGridBackdrop(drawCtx, g.gridMode || "dot"); });
  document.getElementById("sp-draw-save-file-btn")?.addEventListener("click", () => {
    if (!drawCanvas) return; const url = drawCanvas.toDataURL("image/png"), s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId); if (!p) return;
    const fname = `sketch-${Date.now().toString().slice(-4)}.png`; p.files[fname] = url; g.drawingDataUrl = url;
    p.uploads.unshift({ id: "up_" + Date.now(), name: fname, size: Math.round(url.length * 0.75), kind: "image", dataUrl: url, note: "Saved from Draw canvas" });
    saveSpacesStore(s); renderSpacesWorkspace(); alert(`Saved "${fname}" to this project.`);
  });
  document.getElementById("sp-draw-dl-btn")?.addEventListener("click", () => { if (!drawCanvas) return; const a = document.createElement("a"); a.href = drawCanvas.toDataURL("image/png"); a.download = `stickore-${getActiveGuildBundle().gid}-sketch.png`; a.click(); });

  /* =========================================================
     MODE: TASKS (KANBAN)
     ========================================================= */
  function renderTasksBoard() {
    const board = document.getElementById("sp-kanban-board"); if (!board) return;
    const tasks = getActiveGuildBundle().proj.tasks || [], done = tasks.filter((t) => t.status === "done").length, pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
    const bar = document.getElementById("sp-task-progress-fill"), txt = document.getElementById("sp-task-progress-txt");
    if (bar) bar.style.width = `${pct}%`; if (txt) txt.textContent = `${done}/${tasks.length} complete (${pct}%)`;
    const cols = [{ id: "todo", label: "To Do" }, { id: "doing", label: "Doing" }, { id: "done", label: "Done" }];
    board.innerHTML = "";
    cols.forEach((col, ci) => {
      const colEl = document.createElement("div"); colEl.className = "sp-kanban-col";
      colEl.innerHTML = `<div class="sp-subbar" style="padding:7px 10px;"><strong>${col.label}</strong><span class="muted small">${tasks.filter((t) => t.status === col.id).length}</span></div>`;
      const list = document.createElement("div"); list.className = "layers-list";
      tasks.filter((t) => t.status === col.id).forEach((t) => {
        const card = document.createElement("div"); card.className = "hub-card"; card.style.padding = "10px";
        card.innerHTML = `<span class="official-badge" style="align-self:flex-start;">${escSp((t.prio || "med").toUpperCase())}</span><div style="font-size:0.84rem;">${escSp(t.text)}</div>`;
        const row = document.createElement("div"); row.className = "btn-row";
        if (ci > 0) { const pBtn = document.createElement("button"); pBtn.className = "btn btn-mini"; pBtn.textContent = "Back"; pBtn.addEventListener("click", () => moveTask(t.id, cols[ci - 1].id)); row.appendChild(pBtn); }
        if (ci < 2) { const nBtn = document.createElement("button"); nBtn.className = "btn btn-mini active"; nBtn.textContent = "Next"; nBtn.addEventListener("click", () => moveTask(t.id, cols[ci + 1].id)); row.appendChild(nBtn); }
        const dBtn = document.createElement("button"); dBtn.className = "btn btn-mini btn-danger-mini"; dBtn.innerHTML = spSvg("trash"); dBtn.addEventListener("click", () => deleteTask(t.id)); row.appendChild(dBtn);
        card.appendChild(row); list.appendChild(card);
      });
      colEl.appendChild(list); board.appendChild(colEl);
    });
  }
  function moveTask(tid, st) { const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId), t = p?.tasks.find((x) => x.id === tid); if (t) { t.status = st; saveSpacesStore(s); renderTasksBoard(); } }
  function deleteTask(tid) { const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId); if (p) { p.tasks = p.tasks.filter((x) => x.id !== tid); saveSpacesStore(s); renderTasksBoard(); } }
  document.getElementById("sp-add-task-form")?.addEventListener("submit", (e) => {
    e.preventDefault(); const inp = document.getElementById("sp-task-input"), prio = document.getElementById("sp-task-prio").value, text = inp.value.trim(); if (!text) return;
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
    if (p) { p.tasks.unshift({ id: "t_" + Date.now(), text, status: "todo", prio }); saveSpacesStore(s); inp.value = ""; renderTasksBoard(); }
  });

  /* =========================================================
     MODE: PUBLISH & BUNDLE
     ========================================================= */
  function exportProjectBundle() {
    const { gid, proj, doc, gData } = getActiveGuildBundle();
    const blob = new Blob([JSON.stringify({ stickoreSpaceBundle: 3, guild: gid, project: proj, doc, drawingDataUrl: gData.drawingDataUrl || "" }, null, 2)], { type: "application/json" });
    const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = `${proj.name}.stickore.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1200);
  }
  function renderPublishPane() {
    const { meta, gData, proj, doc } = getActiveGuildBundle();
    const tInp = document.getElementById("sp-pub-title"); if (tInp && !tInp.value) tInp.value = proj.name;
    const doneT = (proj.tasks || []).filter((t) => t.status === "done").length;
    const hasCode = gData.enabledModes.includes("code");
    document.getElementById("sp-export-html-btn").hidden = !hasCode;
    document.getElementById("sp-pub-app-btn").hidden = !hasCode;
    document.getElementById("sp-pub-assets-list").innerHTML = `
      <div class="layer-row"><span><strong>Guild:</strong> ${escSp(meta.name)}</span></div>
      <div class="layer-row"><span><strong>Uploaded Files:</strong> ${(proj.uploads || []).length}</span></div>
      <div class="layer-row"><span><strong>Connected Apps:</strong> ${(proj.connectedApps || []).length}</span></div>
      <div class="layer-row"><span><strong>Notebook Docs:</strong> ${gData.docs.length} (${escSp(doc.title || "Untitled")})</span></div>
      <div class="layer-row"><span><strong>Tasks Done:</strong> ${doneT}/${(proj.tasks || []).length}</span></div>
      ${hasCode ? `<div class="layer-row"><span><strong>Code Files:</strong> ${Object.keys(proj.files).length}</span></div>` : ""}
    `;
  }
  document.getElementById("sp-export-html-btn")?.addEventListener("click", () => { const { proj } = getActiveGuildBundle(), b = new Blob([buildCombinedHtml(proj)], { type: "text/html" }), u = URL.createObjectURL(b), a = document.createElement("a"); a.href = u; a.download = `${proj.name}.html`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1200); });
  document.getElementById("sp-export-bundle-btn")?.addEventListener("click", exportProjectBundle);
  document.getElementById("sp-import-bundle-input")?.addEventListener("change", (e) => {
    const f = e.target.files[0]; if (!f) return; const r = new FileReader();
    r.onload = (ev) => {
      try {
        const b = JSON.parse(ev.target.result); if (!b?.project) { alert("Invalid bundle."); return; }
        const s = getSpacesStore(), gid = GUILD_META[b.guild] ? b.guild : s.activeGuildId, pid = "proj_" + Date.now();
        s.activeGuildId = gid;
        s.guilds[gid].projects.unshift({ id: pid, name: String(b.project.name || "imported").replace(/[^a-z0-9_-]/gi, "-"), files: b.project.files || {}, snapshots: b.project.snapshots || [], tasks: b.project.tasks || [], uploads: b.project.uploads || [], connectedApps: b.project.connectedApps || [] });
        s.guilds[gid].activeProjectId = pid; if (b.drawingDataUrl) s.guilds[gid].drawingDataUrl = safeImgSp(b.drawingDataUrl);
        saveSpacesStore(s); renderSpacesWorkspace(); alert("Project bundle imported!");
      } catch { alert("Could not read JSON bundle."); }
    }; r.readAsText(f); e.target.value = "";
  });
  document.getElementById("sp-pub-app-btn")?.addEventListener("click", () => { if (typeof window.getHubData !== "function") return; const { gid, proj } = getActiveGuildBundle(), title = document.getElementById("sp-pub-title").value.trim() || proj.name, desc = document.getElementById("sp-pub-desc").value.trim() || `Built in ${gid} Guild Space.`, price = Math.max(0, parseInt(document.getElementById("sp-pub-price").value, 10) || 0), h = window.getHubData(); h.apps.unshift({ id: uid("app_"), title, creator: state.user, guild: gid, tag: "Guild Build", price, desc, url: "", htmlCode: buildCombinedHtml(proj), upvotes: 1, comments: [] }); window.saveHubData(h); showView("sellers"); document.querySelector('[data-market-part="others"]')?.click(); });
  document.getElementById("sp-pub-doc-btn")?.addEventListener("click", () => { if (typeof window.getHubData !== "function") return; const { gid, meta, doc } = getActiveGuildBundle(), h = window.getHubData(); h.articles.unshift({ id: uid("art_"), journal: `${meta.name} Journal`, title: doc.title || "Guild Draft", author: state.user, guild: gid, topic: "Journal", access: "free", price: 0, previewPct: 1, guildOnly: false, likes: 0, body: doc.body || "" }); window.saveHubData(h); showView("newsstand"); });
  document.getElementById("sp-pub-art-btn")?.addEventListener("click", () => { const { gid, gData, proj } = getActiveGuildBundle(), imgUrl = safeImgSp(gData.drawingDataUrl || (drawCanvas ? drawCanvas.toDataURL("image/png") : "")); if (!imgUrl) { alert("Draw or upload artwork first."); return; } const p = getPlatformData(); p.marketItems.unshift({ id: uid("mkt_"), title: document.getElementById("sp-pub-title").value.trim() || `${proj.name} Art`, category: "Design", guild: gid, seller: state.user, price: Math.max(0, parseInt(document.getElementById("sp-pub-price").value, 10) || 0), maxCopies: 0, remaining: 0, hash: uid("h_"), imgSrc: imgUrl }); savePlatformData(p); showView("sellers"); document.querySelector('[data-market-part="designs"]')?.click(); });
  document.getElementById("sp-share-srv-btn")?.addEventListener("click", () => { if (typeof window.getServersData !== "function") return; const { gid, gData, proj, doc } = getActiveGuildBundle(), sd = window.getServersData(), srv = sd.servers.find((x) => x.guild === gid) || sd.servers[0]; if (!srv) return; sd.messages.push({ id: uid("m_"), serverId: srv.id, channelId: "wip-critique", author: state.user, role: "Guild Builder", text: `Shared from ${proj.name}: ${document.getElementById("sp-pub-desc").value.trim() || doc.title || "Latest WIP."}`, imgSrc: safeImgSp(gData.drawingDataUrl), pinned: false, forkedFrom: null, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), replies: [] }); window.saveServersData(sd); window.openSpecificGuildServer(srv.id); });

  window.openGuildSpace = function (guildId) {
    stopMetronome();
    const s = getSpacesStore();
    if (GUILD_META[guildId]) { s.activeGuildId = guildId; spState.mode = GUILD_META[guildId].defaultMode; }
    saveSpacesStore(s); showView("spaces");
  };
  window.onSpacesViewOpen = function () {
    const { gid } = getActiveGuildBundle();
    if (!getActiveGuildBundle().gData.enabledModes.includes(spState.mode)) spState.mode = GUILD_META[gid].defaultMode;
    renderSpacesWorkspace();
  };
})();
