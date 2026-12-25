/* =========================================================
   spaces.js — Guild Spaces v2 (IDE, Docs, Tasks & Whiteboard)
   ========================================================= */

(function () {
  const STORAGE_SPACES_KEY = "stickore_guild_spaces_v1";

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

  const GUILD_META = {
    game: {
      icon: "play", name: "Game Devs & Interactive", accent: "#a855f7",
      sub: "Playable Canvas engines, game design docs & pixel sprite boards.",
      defaultGrid: "pixel",
      docTitle: "Game Design Document",
      docTemplate: `# Game Design Document\n\n## Core Loop\n- Move, dodge, collect Crowns\n- Escalating wave speed\n\n## Controls\n- Arrow Keys / WASD / Touch\n\n## Checklist\n- [ ] Smooth frame loop\n- [ ] Collision & scoring`,
      snippets: [
        { label: "AABB Collision", code: `\nfunction hits(a, b) {\n  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;\n}\n` },
        { label: "WASD Keys", code: `\nconst keys = {};\naddEventListener("keydown", e => keys[e.key.toLowerCase()] = true);\naddEventListener("keyup", e => keys[e.key.toLowerCase()] = false);\n` },
        { label: "Particles", code: `\nfunction spawnBurst(list, x, y, col) {\n  for (let i = 0; i < 12; i++) list.push({ x, y, vx: (Math.random()-0.5)*5, vy: (Math.random()-0.5)*5, life: 30, col });\n}\n` },
      ],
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
      docTitle: "Spatial Specification",
      docTemplate: `# Spatial Specification\n\n## Dimensions & Scale\n- Scale: 1 sq = 10 cm\n- Total Footprint: 4.2m × 3.0m\n\n## Materials\n- Matte anodized aluminum\n- Acoustic oak slat paneling`,
      snippets: [
        { label: "SVG Room Box", code: `\n<rect x="40" y="40" width="160" height="100" fill="none" stroke="#38bdf8" stroke-width="2"/>\n` },
        { label: "Area Calc JS", code: `\nfunction calcAreaM2(wCm, hCm) { return ((wCm / 100) * (hCm / 100)).toFixed(2) + " m²"; }\nconsole.log("Zone Area:", calcAreaM2(420, 300));\n` },
      ],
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
      docTitle: "Agent Specification",
      docTemplate: `# Agent Specification\n\n## System Role\nYou are a concise, accurate tutor.\n\n## Guardrails\n- Never fabricate citations\n- Keep answers under 4 bullet points`,
      snippets: [
        { label: "Intent Router", code: `\nconst intents = [{ match: /price|cost/i, reply: "Check the Marketplace tab for prices." }];\nfunction route(msg) { const hit = intents.find(i => i.match.test(msg)); return hit ? hit.reply : "Tell me more!"; }\n` },
        { label: "Prompt Template", code: `\nconst buildPrompt = (role, task) => \`You are a \${role}. Complete this clearly: \${task}\`;\n` },
      ],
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
      docTitle: "Sticker Pack Brief",
      docTemplate: `# Sticker Pack Concept\n\n## Theme\nRetro Holographic Badges\n\n## Dimensions\n- Die-cut border: 3mm white edge\n- Export: 1cm gridded PNG`,
      snippets: [
        { label: "SVG Badge", code: `\n<svg width="120" height="120" viewBox="0 0 120 120"><rect x="8" y="8" width="104" height="104" rx="24" fill="#ec4899" stroke="#fff" stroke-width="5"/><text x="60" y="66" fill="#fff" font-size="14" font-weight="bold" text-anchor="middle">BADGE</text></svg>\n` },
        { label: "CSS Glow", code: `\n.sticker { filter: drop-shadow(0 6px 14px rgba(244,114,182,0.5)); }\n` },
      ],
      files: {
        "index.html": `<!DOCTYPE html>\n<html>\n<head><link rel="stylesheet" href="style.css"></head>\n<body>\n  <svg width="180" height="180" viewBox="0 0 180 180">\n    <circle cx="90" cy="90" r="76" fill="#ec4899" stroke="#fff" stroke-width="8"/>\n    <text x="90" y="98" font-size="18" font-weight="bold" fill="#fff" text-anchor="middle">STICKORE</text>\n    <text x="90" y="132" font-size="12" font-weight="bold" fill="#fff" text-anchor="middle">ORIGINAL ART</text>\n  </svg>\n  <script src="app.js"></script>\n</body>\n</html>`,
        "style.css": `body { margin:0; background:#140914; display:flex; align-items:center; justify-content:center; height:100vh; }`,
        "app.js": `console.log("SVG Sticker Preview rendered.");`,
      },
    },
    writers: {
      icon: "pen", name: "Writers & Educators", accent: "#34d399",
      sub: "Interactive zines, multi-doc notebooks & lesson drafts.",
      defaultGrid: "light",
      docTitle: "Feature Article Draft",
      docTemplate: `# Feature Headline\n\n*By Student Press*\n\n> A strong pull-quote sets the tone.\n\n## Key Takeaways\n1. Insight one\n2. Insight two`,
      snippets: [
        { label: "Article Card", code: `\n<article style="max-width:480px;margin:auto;line-height:1.7;"><h2>Title</h2><p>Your story starts here.</p></article>\n` },
        { label: "Flashcard JS", code: `\nconst cards = [{ q: "Capital of India?", a: "New Delhi" }];\nconsole.log("Loaded", cards.length, "flashcard(s).");\n` },
      ],
      files: {
        "index.html": `<!DOCTYPE html>\n<html>\n<head><link rel="stylesheet" href="style.css"></head>\n<body>\n  <article>\n    <small>INTERACTIVE ZINE</small>\n    <h1>The Future of Student Makers</h1>\n    <p>Edit this HTML or switch to the <b>Write</b> tab for multi-doc drafting.</p>\n  </article>\n  <script src="app.js"></script>\n</body>\n</html>`,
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
      snippets: [
        { label: "Fetch JSON", code: `\nasync function getJson(url) { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return r.json(); }\n` },
        { label: "Flex Center", code: `\n.center { display:flex; align-items:center; justify-content:center; gap:12px; }\n` },
        { label: "LocalStorage", code: `\nconst save = (k, v) => localStorage.setItem(k, JSON.stringify(v));\nconst load = (k, fb = null) => { try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } };\n` },
      ],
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
      docTitle: "Lyrics & Track Sheet",
      docTemplate: `# Track Sheet\n\n- **BPM:** 110\n- **Key:** C Minor\n\n## Verse 1\nWrite your lyrics or voiceover script here...`,
      snippets: [
        { label: "Kick Drum", code: `\nfunction kick() { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(140, ac.currentTime); o.frequency.exponentialRampToValueAtTime(35, ac.currentTime + 0.14); g.gain.setValueAtTime(0.6, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.18); o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.2); }\n` },
      ],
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
      snippets: [
        { label: "Fade Keyframes", code: `\n@keyframes fadeIn { from { opacity:0; transform:translateY(12px); } to { opacity:1; transform:none; } }\n` },
      ],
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
      docTitle: "Wiring & Pinout Spec",
      docTemplate: `# Robotics Spec\n\n## Pin Mapping\n- D2: Ultrasonic Trig\n- D3: Ultrasonic Echo\n- D9: Left Motor PWM\n- D10: Right Motor PWM`,
      snippets: [
        { label: "Map Range", code: `\nfunction mapVal(v, inMin, inMax, outMin, outMax) { return ((v - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin; }\n` },
        { label: "PID Step", code: `\nlet errSum = 0, lastErr = 0;\nfunction pid(target, cur, kp=0.8, ki=0.01, kd=0.1) { const err = target - cur; errSum += err; const d = err - lastErr; lastErr = err; return kp*err + ki*errSum + kd*d; }\n` },
      ],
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
      docTitle: "Brand Voice & Launch Playbook",
      docTemplate: `# Brand Playbook\n\n## Tagline\nBuild bold. Ship together.\n\n## Color Tokens\n- Primary: #0A84FF\n- Accent: #FFD60A`,
      snippets: [
        { label: "Glass Card CSS", code: `\n.glass-box { background:rgba(255,255,255,0.06); backdrop-filter:blur(20px); border:1px solid rgba(255,255,255,0.12); border-radius:18px; padding:20px; }\n` },
      ],
      files: {
        "index.html": `<!DOCTYPE html>\n<html>\n<head><link rel="stylesheet" href="style.css"></head>\n<body>\n  <div class="glass"><h3>Brand Kit Card</h3><p>Clean hierarchy and glass depth.</p><button>Get Started</button></div>\n  <script src="app.js"></script>\n</body>\n</html>`,
        "style.css": `body { margin:0; background:radial-gradient(circle at top,#1e293b,#09090b); color:#fff; font-family:-apple-system,sans-serif; display:flex; align-items:center; justify-content:center; height:100vh; }\n.glass { background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.2); backdrop-filter:blur(16px); padding:24px; border-radius:20px; width:250px; }\nbutton { background:#ffd60a; color:#09090b; border:none; padding:9px 14px; border-radius:10px; font-weight:800; cursor:pointer; }`,
        "app.js": `console.log("Brand UI Kit mounted.");`,
      },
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
  };

  function makeInitialGuildData(guildId) {
    const meta = GUILD_META[guildId] || GUILD_META.web;
    const projId = "proj_" + guildId + "_1";
    const docId = "doc_" + guildId + "_1";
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
          snapshots: [],
          tasks: [
            { id: "t1", text: "Customize starter code", status: "todo", prio: "med" },
            { id: "t2", text: "Draft spec in Write tab", status: "doing", prio: "low" },
          ],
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
        g.projects.forEach((p) => {
          if (p.name && /[,/]/.test(p.name)) { p.name = `${gid}-starter`; changed = true; }
          if (!Array.isArray(p.snapshots)) { p.snapshots = []; changed = true; }
          if (!Array.isArray(p.tasks)) { p.tasks = []; changed = true; }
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
    if (proj.files[gData.activeFile] === undefined) gData.activeFile = fileKeys[0] || "index.html";
    const doc = gData.docs.find((d) => d.id === gData.activeDocId) || gData.docs[0];
    gData.activeDocId = doc.id;
    return { store, gid, meta: GUILD_META[gid], gData, proj, doc };
  }

  /* =========================================================
     GUILD RAIL, PROJECT TREE, SNIPPETS & MODE SWITCHING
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
        const s = getSpacesStore(); s.activeGuildId = id; saveSpacesStore(s);
        spState.undoStack = []; spState.redoStack = []; spState.fileFilter = "";
        const fi = document.getElementById("sp-file-filter"); if (fi) fi.value = "";
        renderSpacesWorkspace();
      });
      rail.appendChild(b);
    });
  }

  function renderSpacesWorkspace() {
    renderGuildRail();
    const { gid, meta, gData, proj } = getActiveGuildBundle();

    const badge = document.getElementById("sp-guild-badge");
    if (badge) { badge.innerHTML = `${spSvg(meta.icon)} ${escSp(meta.name)}`; badge.style.borderColor = meta.accent; }
    const sub = document.getElementById("sp-guild-subtitle");
    if (sub) sub.textContent = meta.sub;

    const pSel = document.getElementById("sp-project-select");
    if (pSel) {
      pSel.innerHTML = gData.projects.map((p) => `<option value="${escSp(p.id)}">${escSp(p.name)}</option>`).join("");
      pSel.value = proj.id;
    }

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
            renderSpacesWorkspace();
          });
          fList.appendChild(btn);
        });
    }

    const snips = document.getElementById("sp-snippets-list");
    if (snips) {
      snips.innerHTML = "";
      (meta.snippets || []).forEach((sn) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn btn-mini";
        b.style.justifyContent = "flex-start";
        b.textContent = `+ ${sn.label}`;
        b.addEventListener("click", () => {
          if (spState.mode !== "code") { spState.mode = "code"; renderSpacesWorkspace(); }
          const ed = document.getElementById("sp-code-editor");
          if (!ed || ed.hidden) return;
          const pos = ed.selectionStart ?? ed.value.length;
          ed.value = ed.value.slice(0, pos) + sn.code + ed.value.slice(pos);
          ed.dispatchEvent(new Event("input"));
          ed.focus();
        });
        snips.appendChild(b);
      });
    }

    document.querySelectorAll("[data-sp-mode]").forEach((b) => b.classList.toggle("active", b.dataset.spMode === spState.mode));
    ["code", "write", "draw", "tasks", "publish"].forEach((m) => {
      const pane = document.getElementById(`sp-pane-${m}`);
      if (pane) pane.hidden = spState.mode !== m;
    });

    if (spState.mode === "code") { renderCodeEditor(); renderSnapshotsList(); runCodespacePreview(); }
    if (spState.mode === "write") renderWritePane();
    if (spState.mode === "draw") { renderDrawSwatches(); loadGuildCanvas(); }
    if (spState.mode === "tasks") renderTasksBoard();
    if (spState.mode === "publish") renderPublishPane();
  }

  document.getElementById("sp-project-select")?.addEventListener("change", (e) => {
    const s = getSpacesStore(); s.guilds[s.activeGuildId].activeProjectId = e.target.value; saveSpacesStore(s); renderSpacesWorkspace();
  });

  document.getElementById("sp-file-filter")?.addEventListener("input", (e) => {
    spState.fileFilter = e.target.value; renderSpacesWorkspace();
  });

  document.getElementById("sp-new-project-btn")?.addEventListener("click", () => {
    const { gid, meta } = getActiveGuildBundle();
    const rawName = prompt(`New project name inside ${meta.name}:`, `my-${gid}-app`);
    if (!rawName) return;
    const clean = rawName.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-") || `proj-${Date.now()}`;
    const s = getSpacesStore(), newId = "proj_" + Date.now(), filesCopy = {};
    Object.entries(meta.files).forEach(([k, v]) => { filesCopy[k] = v; });
    s.guilds[gid].projects.unshift({ id: newId, name: clean, files: filesCopy, snapshots: [], tasks: [] });
    s.guilds[gid].activeProjectId = newId;
    s.guilds[gid].activeFile = Object.keys(filesCopy)[0];
    saveSpacesStore(s); renderSpacesWorkspace();
  });

  document.getElementById("sp-rename-project-btn")?.addEventListener("click", () => {
    const { proj } = getActiveGuildBundle();
    const raw = prompt("Rename project:", proj.name);
    if (!raw) return;
    const clean = raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-");
    if (!clean) return;
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === proj.id);
    if (p) { p.name = clean; saveSpacesStore(s); renderSpacesWorkspace(); }
  });

  document.getElementById("sp-del-project-btn")?.addEventListener("click", () => {
    const { gid, gData, proj } = getActiveGuildBundle();
    if (gData.projects.length <= 1) { alert("Each Guild needs at least 1 project."); return; }
    if (!confirm(`Delete project "${proj.name}" and all its files?`)) return;
    const s = getSpacesStore(), g = s.guilds[gid];
    g.projects = g.projects.filter((x) => x.id !== proj.id);
    g.activeProjectId = g.projects[0].id;
    g.activeFile = Object.keys(g.projects[0].files)[0] || "index.html";
    saveSpacesStore(s); renderSpacesWorkspace();
  });

  document.getElementById("sp-new-file-btn")?.addEventListener("click", () => {
    const fname = prompt("New filename (e.g. utils.js, notes.md, data.json):", "notes.md");
    if (!fname) return;
    const clean = fname.trim().replace(/[^\w.\-]/g, "");
    if (!clean) return;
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
    const raw = prompt("Rename file:", gData.activeFile);
    if (!raw) return;
    const clean = raw.trim().replace(/[^\w.\-]/g, "");
    if (!clean || clean === gData.activeFile || proj.files[clean] !== undefined) return;
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === proj.id);
    p.files[clean] = p.files[g.activeFile];
    delete p.files[g.activeFile];
    g.activeFile = clean; saveSpacesStore(s); renderSpacesWorkspace();
  });

  document.getElementById("sp-dup-file-btn")?.addEventListener("click", () => {
    const { gData, proj } = getActiveGuildBundle();
    const base = gData.activeFile.replace(/(\.[^.]+)$/, "-copy$1");
    const copyName = proj.files[base] !== undefined ? `copy-${Date.now().toString().slice(-3)}-${gData.activeFile}` : base;
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === proj.id);
    p.files[copyName] = p.files[g.activeFile];
    g.activeFile = copyName; saveSpacesStore(s); renderSpacesWorkspace();
  });

  document.getElementById("sp-del-file-btn")?.addEventListener("click", () => {
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
    if (!p) return;
    if (Object.keys(p.files).length <= 1) { alert("A project needs at least 1 file."); return; }
    if (!confirm(`Delete "${g.activeFile}" from ${p.name}?`)) return;
    delete p.files[g.activeFile]; g.activeFile = Object.keys(p.files)[0]; saveSpacesStore(s); renderSpacesWorkspace();
  });

  document.querySelectorAll("[data-sp-mode]").forEach((btn) => {
    btn.addEventListener("click", () => { spState.mode = btn.dataset.spMode; renderSpacesWorkspace(); });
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

  /* =========================================================
     MODE 1: CODE EDITOR, FIND/REPLACE, SNAPSHOTS & TERMINAL
     ========================================================= */
  const codeEditor = document.getElementById("sp-code-editor");
  const lineNums = document.getElementById("sp-line-nums");

  function updateLineNumbers() {
    if (!codeEditor || !lineNums) return;
    const count = Math.max(1, codeEditor.value.split("\n").length);
    lineNums.textContent = Array.from({ length: count }, (_, i) => i + 1).join("\n");
  }

  function renderCodeEditor() {
    const { gData, proj } = getActiveGuildBundle();
    const fname = gData.activeFile, content = proj.files[fname] ?? "";
    const fnEl = document.getElementById("sp-active-filename");
    if (fnEl) fnEl.textContent = `${proj.name} / ${fname}`;
    const isImg = typeof content === "string" && content.startsWith("data:image/");
    codeEditor.hidden = isImg; lineNums.hidden = isImg;
    const imgPrev = document.getElementById("sp-file-img-preview");
    if (isImg) {
      const safe = safeImgSp(content);
      if (safe) { imgPrev.src = safe; imgPrev.hidden = false; } else imgPrev.hidden = true;
    } else {
      imgPrev.hidden = true; codeEditor.value = content; updateLineNumbers();
    }
  }

  function renderSnapshotsList() {
    const sel = document.getElementById("sp-snapshot-select"); if (!sel) return;
    const { proj } = getActiveGuildBundle();
    const snaps = proj.snapshots || [];
    sel.innerHTML = snaps.length
      ? snaps.map((sn) => `<option value="${escSp(sn.id)}">${escSp(sn.label)} (${escSp(sn.time)})</option>`).join("")
      : `<option value="">No snapshots yet</option>`;
  }

  function saveSnapshot(labelInput) {
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
    if (!p) return;
    if (!Array.isArray(p.snapshots)) p.snapshots = [];
    const label = (labelInput || "").trim() || `v${p.snapshots.length + 1}`;
    p.snapshots.unshift({ id: "sn_" + Date.now(), label, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), files: JSON.parse(JSON.stringify(p.files)) });
    p.snapshots = p.snapshots.slice(0, 10);
    saveSpacesStore(s); renderSnapshotsList();
    appendTermLine(`Saved snapshot "${label}"`, "sys");
  }

  document.getElementById("sp-save-snap-btn")?.addEventListener("click", () => {
    const lbl = prompt("Snapshot label (e.g. before refactor):", "");
    if (lbl === null) return;
    saveSnapshot(lbl);
  });

  document.getElementById("sp-restore-snap-btn")?.addEventListener("click", () => {
    const id = document.getElementById("sp-snapshot-select")?.value;
    if (!id) return;
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
    const snap = (p?.snapshots || []).find((x) => x.id === id);
    if (!snap || !confirm(`Restore project files to snapshot "${snap.label}"?`)) return;
    p.files = JSON.parse(JSON.stringify(snap.files));
    g.activeFile = Object.keys(p.files)[0] || "index.html";
    saveSpacesStore(s); renderSpacesWorkspace();
    appendTermLine(`Restored snapshot "${snap.label}"`, "sys");
  });

  document.getElementById("sp-format-btn")?.addEventListener("click", () => {
    const { gData } = getActiveGuildBundle();
    if (!codeEditor || codeEditor.hidden) return;
    if (gData.activeFile.endsWith(".json")) {
      try { codeEditor.value = JSON.stringify(JSON.parse(codeEditor.value), null, 2); }
      catch (e) { appendTermLine("JSON Error: " + e.message, "err"); return; }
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
    appendTermLine(`Formatted ${gData.activeFile}`, "sys");
  });

  document.getElementById("sp-find-toggle-btn")?.addEventListener("click", () => {
    const bar = document.getElementById("sp-find-bar");
    if (bar) { bar.hidden = !bar.hidden; if (!bar.hidden) document.getElementById("sp-find-inp")?.focus(); }
  });

  document.getElementById("sp-find-next-btn")?.addEventListener("click", () => {
    const q = document.getElementById("sp-find-inp")?.value || "";
    if (!q || !codeEditor) return;
    const idx = codeEditor.value.toLowerCase().indexOf(q.toLowerCase(), spState.findCursor);
    const pos = idx >= 0 ? idx : codeEditor.value.toLowerCase().indexOf(q.toLowerCase(), 0);
    if (pos >= 0) {
      codeEditor.focus();
      codeEditor.setSelectionRange(pos, pos + q.length);
      spState.findCursor = pos + q.length;
    }
  });

  document.getElementById("sp-replace-all-btn")?.addEventListener("click", () => {
    const q = document.getElementById("sp-find-inp")?.value || "";
    const rep = document.getElementById("sp-replace-inp")?.value ?? "";
    if (!q || !codeEditor) return;
    codeEditor.value = codeEditor.value.split(q).join(rep);
    codeEditor.dispatchEvent(new Event("input"));
  });

  let _codeSaveTimer = null, _autoRunTimer = null;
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
    }, 220);
    if (spState.autoRun) {
      clearTimeout(_autoRunTimer);
      _autoRunTimer = setTimeout(runCodespacePreview, 550);
    }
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
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
      e.preventDefault();
      const bar = document.getElementById("sp-find-bar");
      if (bar) { bar.hidden = false; document.getElementById("sp-find-inp")?.focus(); }
    }
  });

  document.getElementById("sp-autorun-chk")?.addEventListener("change", (e) => { spState.autoRun = e.target.checked; });

  document.querySelectorAll("[data-sp-vp]").forEach((btn) => {
    btn.addEventListener("click", () => {
      spState.viewport = btn.dataset.spVp;
      document.querySelectorAll("[data-sp-vp]").forEach((b) => b.classList.toggle("active", b === btn));
      const frame = document.getElementById("sp-preview-frame");
      if (!frame) return;
      frame.style.width = spState.viewport === "phone" ? "375px" : spState.viewport === "tablet" ? "640px" : "100%";
      frame.style.margin = spState.viewport === "desktop" ? "0" : "0 auto";
    });
  });

  function appendTermLine(text, kind = "info") {
    const out = document.getElementById("sp-terminal-out"); if (!out) return;
    const div = document.createElement("div"); div.className = "sp-term-line " + kind;
    div.textContent = text; out.appendChild(div); out.scrollTop = out.scrollHeight;
  }

  function buildCombinedHtml(proj) {
    let html = proj.files["index.html"] || `<!DOCTYPE html><html><body style="font-family:sans-serif;color:#fff;background:#0b0b0d;padding:20px;"><h3>${escSp(proj.name)}</h3><p>Add an index.html file.</p></body></html>`;
    const css = proj.files["style.css"] || "";
    const js = proj.files["app.js"] || "";

    // Replace local saved image references (e.g. sketch-1234.png) with their Data URLs
    Object.entries(proj.files).forEach(([fname, val]) => {
      if (typeof val === "string" && val.startsWith("data:image/")) {
        const safe = safeImgSp(val);
        if (safe) html = html.split(fname).join(safe);
      }
    });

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
    const frame = document.getElementById("sp-preview-frame"); if (!frame) return;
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

  const termInput = document.getElementById("sp-terminal-input");
  termInput?.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" && spState.termHistory.length) {
      e.preventDefault();
      spState.termHistIdx = Math.min(spState.termHistory.length - 1, spState.termHistIdx + 1);
      termInput.value = spState.termHistory[spState.termHistIdx] || "";
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      spState.termHistIdx = Math.max(-1, spState.termHistIdx - 1);
      termInput.value = spState.termHistIdx >= 0 ? spState.termHistory[spState.termHistIdx] : "";
    }
  });

  document.getElementById("sp-terminal-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = termInput.value.trim(); if (!raw) return;
    spState.termHistory.unshift(raw); spState.termHistIdx = -1;
    termInput.value = "";
    appendTermLine(`$ ${raw}`, "cmd");
    const [cmd, ...args] = raw.split(/\s+/);
    const { meta, gData, proj } = getActiveGuildBundle();

    if (cmd === "help") appendTermLine("help | ls | run | cat <f> | touch <f> | rm <f> | mv <a> <b> | grep <txt> | wc <f> | snapshot [name] | snapshots | date | guild | export | clear", "sys");
    else if (cmd === "ls") appendTermLine(Object.keys(proj.files).join("   "), "log");
    else if (cmd === "run") runCodespacePreview();
    else if (cmd === "date") appendTermLine(new Date().toString(), "log");
    else if (cmd === "clear") document.getElementById("sp-terminal-out").innerHTML = "";
    else if (cmd === "guild") appendTermLine(`${meta.name} | Project: ${proj.name} | Files: ${Object.keys(proj.files).length}`, "sys");
    else if (cmd === "cat") appendTermLine(proj.files[args[0]] !== undefined ? String(proj.files[args[0]]).slice(0, 800) : `Not found: ${args[0]}`, "log");
    else if (cmd === "wc") {
      const val = proj.files[args[0]];
      if (val === undefined) appendTermLine(`Not found: ${args[0]}`, "warn");
      else appendTermLine(`${String(val).split("\n").length} lines, ${String(val).split(/\s+/).filter(Boolean).length} words, ${String(val).length} chars`, "log");
    } else if (cmd === "grep" && args[0]) {
      const q = args.join(" ").toLowerCase(), hits = [];
      Object.entries(proj.files).forEach(([fn, v]) => {
        if (String(v).startsWith("data:image/")) return;
        String(v).split("\n").forEach((ln, idx) => { if (ln.toLowerCase().includes(q)) hits.push(`${fn}:${idx + 1} ${ln.trim()}`); });
      });
      appendTermLine(hits.length ? hits.slice(0, 12).join("\n") : "No matches.", "log");
    } else if (cmd === "touch" && args[0]) {
      const s = getSpacesStore(), fn = args[0].replace(/[^\w.\-]/g, "");
      const p = s.guilds[s.activeGuildId].projects.find((x) => x.id === gData.activeProjectId);
      if (p && fn) { p.files[fn] = p.files[fn] ?? ""; s.guilds[s.activeGuildId].activeFile = fn; saveSpacesStore(s); renderSpacesWorkspace(); appendTermLine(`Created ${fn}`, "sys"); }
    } else if (cmd === "rm" && args[0]) {
      const s = getSpacesStore(), p = s.guilds[s.activeGuildId].projects.find((x) => x.id === gData.activeProjectId);
      if (p && p.files[args[0]] !== undefined && Object.keys(p.files).length > 1) { delete p.files[args[0]]; saveSpacesStore(s); renderSpacesWorkspace(); appendTermLine(`Removed ${args[0]}`, "sys"); }
      else appendTermLine("Cannot remove file.", "warn");
    } else if (cmd === "mv" && args[0] && args[1]) {
      const s = getSpacesStore(), fn = args[1].replace(/[^\w.\-]/g, ""), p = s.guilds[s.activeGuildId].projects.find((x) => x.id === gData.activeProjectId);
      if (p && p.files[args[0]] !== undefined && fn) { p.files[fn] = p.files[args[0]]; delete p.files[args[0]]; s.guilds[s.activeGuildId].activeFile = fn; saveSpacesStore(s); renderSpacesWorkspace(); appendTermLine(`Renamed ${args[0]} -> ${fn}`, "sys"); }
    } else if (cmd === "snapshot") saveSnapshot(args.join(" "));
    else if (cmd === "snapshots") appendTermLine((proj.snapshots || []).map((sn) => `${sn.label} (${sn.time})`).join(" | ") || "No snapshots.", "log");
    else if (cmd === "export") exportProjectBundle();
    else appendTermLine(`Unknown command: ${cmd}. Type 'help'.`, "warn");
  });

  /* =========================================================
     MODE 2: MULTI-DOC NOTEBOOK & MARKDOWN STUDIO
     ========================================================= */
  function renderWritePane() {
    const { gData, doc } = getActiveGuildBundle();
    const dSel = document.getElementById("sp-doc-select");
    if (dSel) {
      dSel.innerHTML = gData.docs.map((d) => `<option value="${escSp(d.id)}">${escSp(d.title || "Untitled")}</option>`).join("");
      dSel.value = doc.id;
    }
    document.getElementById("sp-doc-title").value = doc.title || "";
    document.getElementById("sp-doc-editor").value = doc.body || "";

    const split = document.getElementById("sp-write-split");
    const ed = document.getElementById("sp-doc-editor"), prev = document.getElementById("sp-doc-preview");
    if (split && ed && prev) {
      ed.hidden = spState.writeLayout === "preview";
      prev.hidden = spState.writeLayout === "edit";
      split.style.gridTemplateColumns = spState.writeLayout === "split" ? "minmax(0,1fr) minmax(0,1fr)" : "minmax(0,1fr)";
    }
    updateDocPreview();
  }

  function updateDocPreview() {
    const text = document.getElementById("sp-doc-editor").value;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const paras = text.trim() ? text.trim().split(/\n\s*\n/).length : 0;
    document.getElementById("sp-doc-stats").textContent = `${words} words • ${text.length} chars • ${paras} paragraphs • ${Math.max(1, Math.ceil(words / 180))} min read`;

    const html = escSp(text)
      .replace(/^### (.*)$/gm, "<h3>$1</h3>")
      .replace(/^## (.*)$/gm, "<h2>$1</h2>")
      .replace(/^# (.*)$/gm, "<h1>$1</h1>")
      .replace(/^&gt; (.*)$/gm, '<blockquote style="border-left:3px solid rgba(255,255,255,0.28);padding-left:10px;color:#cbd5e1;margin:6px 0;">$1</blockquote>')
      .replace(/^---$/gm, '<hr style="border:none;border-top:1px solid rgba(255,255,255,0.14);margin:10px 0;"/>')
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.*?)\*/g, "<em>$1</em>")
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
        const s = safeUrlSp(url);
        return s ? `<a href="${escSp(s)}" target="_blank" rel="noopener noreferrer" style="color:#93c5fd;">${label}</a>` : label;
      })
      .replace(/^- \[ \] (.*)$/gm, "[ ] $1")
      .replace(/^- \[x\] (.*)$/gm, "[x] $1")
      .replace(/^- (.*)$/gm, "• $1");
    document.getElementById("sp-doc-preview").innerHTML = html;
  }

  document.getElementById("sp-doc-select")?.addEventListener("change", (e) => {
    const s = getSpacesStore(); s.guilds[s.activeGuildId].activeDocId = e.target.value; saveSpacesStore(s); renderWritePane();
  });
  document.getElementById("sp-new-doc-btn")?.addEventListener("click", () => {
    const title = prompt("New document title:", "Untitled Note");
    if (!title) return;
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], did = "doc_" + Date.now();
    g.docs.unshift({ id: did, title: title.trim(), body: `# ${title.trim()}\n\n` });
    g.activeDocId = did; saveSpacesStore(s); renderWritePane();
  });
  document.getElementById("sp-del-doc-btn")?.addEventListener("click", () => {
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId];
    if (g.docs.length <= 1) { alert("Keep at least 1 document."); return; }
    if (!confirm("Delete this document?")) return;
    g.docs = g.docs.filter((d) => d.id !== g.activeDocId);
    g.activeDocId = g.docs[0].id; saveSpacesStore(s); renderWritePane();
  });
  document.querySelectorAll("[data-sp-wlayout]").forEach((btn) => {
    btn.addEventListener("click", () => {
      spState.writeLayout = btn.dataset.spWlayout;
      document.querySelectorAll("[data-sp-wlayout]").forEach((b) => b.classList.toggle("active", b === btn));
      renderWritePane();
    });
  });

  document.getElementById("sp-doc-title")?.addEventListener("input", (e) => {
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], d = g.docs.find((x) => x.id === g.activeDocId);
    if (d) { d.title = e.target.value; saveSpacesStore(s); }
  });
  document.getElementById("sp-doc-editor")?.addEventListener("input", (e) => {
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], d = g.docs.find((x) => x.id === g.activeDocId);
    if (d) { d.body = e.target.value; saveSpacesStore(s); }
    updateDocPreview();
  });

  document.querySelectorAll("[data-md-fmt]").forEach((b) => {
    b.addEventListener("click", () => {
      const ed = document.getElementById("sp-doc-editor"), fmt = b.dataset.mdFmt;
      const map = {
        h1: "\n# Heading\n", h2: "\n## Section\n", bold: "**bold**", italic: "*italic*",
        quote: "\n> Quote line\n", code: "\n```\n// code\n```\n", check: "\n- [ ] Task item",
        table: "\n| Col A | Col B |\n| --- | --- |\n| Val 1 | Val 2 |\n",
      };
      const pos = ed.selectionStart;
      ed.value = ed.value.slice(0, pos) + (map[fmt] || "") + ed.value.slice(ed.selectionEnd);
      ed.dispatchEvent(new Event("input")); ed.focus();
    });
  });

  document.getElementById("sp-doc-template-btn")?.addEventListener("click", () => {
    const { meta } = getActiveGuildBundle();
    if (!confirm(`Replace this doc with ${meta.name} template?`)) return;
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], d = g.docs.find((x) => x.id === g.activeDocId);
    if (d) { d.title = meta.docTitle; d.body = meta.docTemplate; saveSpacesStore(s); renderWritePane(); }
  });
  document.getElementById("sp-doc-save-file-btn")?.addEventListener("click", () => {
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId), d = g.docs.find((x) => x.id === g.activeDocId);
    if (!p || !d) return;
    p.files["README.md"] = `# ${d.title || "Notes"}\n\n${d.body || ""}`;
    g.activeFile = "README.md"; saveSpacesStore(s);
    alert("Saved to README.md in this Guild project.");
  });
  document.getElementById("sp-doc-dl-btn")?.addEventListener("click", () => {
    const { doc } = getActiveGuildBundle();
    const a = document.createElement("a");
    a.href = "data:text/markdown;charset=utf-8," + encodeURIComponent(`# ${doc.title}\n\n${doc.body}`);
    a.download = `${(doc.title || "doc").toLowerCase().replace(/\s+/g, "-")}.md`;
    a.click();
  });

  /* =========================================================
     MODE 3: SUPERCHARGED WHITEBOARD (Arrow, Highlighter, Symmetry, Redo, Ref Image)
     ========================================================= */
  const drawCanvas = document.getElementById("sp-draw-canvas");
  const drawCtx = drawCanvas ? drawCanvas.getContext("2d") : null;

  function renderDrawSwatches() {
    const wrap = document.getElementById("sp-draw-swatches"); if (!wrap) return;
    wrap.innerHTML = "";
    SWATCHES.forEach((hex) => {
      const sw = document.createElement("button");
      sw.type = "button"; sw.className = "sp-swatch"; sw.style.background = hex; sw.title = hex;
      sw.addEventListener("click", () => { document.getElementById("sp-draw-color").value = hex; });
      wrap.appendChild(sw);
    });
  }

  function drawGuildGridBackdrop(ctx, mode, refUrl = "") {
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
    if (refUrl) {
      const safe = safeImgSp(refUrl);
      if (safe) {
        const refImg = new Image();
        refImg.onload = () => { ctx.save(); ctx.globalAlpha = 0.35; ctx.drawImage(refImg, 0, 0, w, h); ctx.restore(); };
        refImg.src = safe;
      }
    }
  }

  function loadGuildCanvas() {
    if (!drawCtx) return;
    const { gData } = getActiveGuildBundle();
    document.getElementById("sp-draw-grid").value = gData.gridMode || "dot";
    drawGuildGridBackdrop(drawCtx, gData.gridMode || "dot", gData.bgRefDataUrl);
    const safe = gData.drawingDataUrl ? safeImgSp(gData.drawingDataUrl) : "";
    if (safe) {
      const im = new Image();
      im.onload = () => { drawCtx.drawImage(im, 0, 0, drawCanvas.width, drawCanvas.height); };
      im.src = safe;
    }
  }

  function saveGuildCanvasData() {
    if (!drawCanvas) return;
    const s = getSpacesStore(); s.guilds[s.activeGuildId].drawingDataUrl = drawCanvas.toDataURL("image/png"); saveSpacesStore(s);
  }
  function pushDrawUndo() {
    if (!drawCanvas) return;
    spState.undoStack.push(drawCanvas.toDataURL("image/png"));
    if (spState.undoStack.length > 20) spState.undoStack.shift();
    spState.redoStack = [];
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
  document.getElementById("sp-draw-sym-btn")?.addEventListener("click", (e) => {
    spState.symmetry = !spState.symmetry;
    e.currentTarget.classList.toggle("active", spState.symmetry);
  });
  document.getElementById("sp-draw-size")?.addEventListener("input", (e) => {
    document.getElementById("sp-draw-size-val").textContent = e.target.value;
  });
  document.getElementById("sp-draw-grid")?.addEventListener("change", (e) => {
    const s = getSpacesStore(); s.guilds[s.activeGuildId].gridMode = e.target.value; saveSpacesStore(s); loadGuildCanvas();
  });
  document.getElementById("sp-draw-ref-input")?.addEventListener("change", (e) => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = (ev) => {
      const safe = safeImgSp(ev.target.result); if (!safe) return;
      const s = getSpacesStore(); s.guilds[s.activeGuildId].bgRefDataUrl = safe; saveSpacesStore(s); loadGuildCanvas();
    };
    r.readAsDataURL(f);
  });

  function drawStrokeSegment(fromPt, toPt, color, size, tool) {
    const w = drawCanvas.width;
    const apply = (p1, p2) => {
      drawCtx.save();
      drawCtx.lineCap = "round"; drawCtx.lineJoin = "round";
      drawCtx.globalAlpha = tool === "highlighter" ? 0.25 : 1;
      drawCtx.lineWidth = tool === "eraser" ? size * 3 : tool === "highlighter" ? size * 4 : size;
      drawCtx.strokeStyle = tool === "eraser" ? "#0b0d14" : color;
      drawCtx.beginPath(); drawCtx.moveTo(p1.x, p1.y); drawCtx.lineTo(p2.x, p2.y); drawCtx.stroke();
      drawCtx.restore();
    };
    apply(fromPt, toPt);
    if (spState.symmetry && tool !== "eraser") apply({ x: w - fromPt.x, y: fromPt.y }, { x: w - toPt.x, y: toPt.y });
  }

  function drawArrow(ctx, p1, p2, color, size) {
    const head = Math.max(10, size * 3), angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = size; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(p2.x, p2.y);
    ctx.lineTo(p2.x - head * Math.cos(angle - Math.PI / 6), p2.y - head * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(p2.x - head * Math.cos(angle + Math.PI / 6), p2.y - head * Math.sin(angle + Math.PI / 6));
    ctx.closePath(); ctx.fill(); ctx.restore();
  }

  drawCanvas?.addEventListener("pointerdown", (e) => {
    const pt = getDrawCoords(e); pushDrawUndo();
    const color = document.getElementById("sp-draw-color").value;
    const size = parseInt(document.getElementById("sp-draw-size").value, 10) || 4;
    if (spState.drawTool === "text") {
      const txt = document.getElementById("sp-draw-text-inp").value.trim() || prompt("Stamp label:", "Note") || "";
      if (txt) { drawCtx.save(); drawCtx.fillStyle = color; drawCtx.font = `bold ${Math.max(14, size * 3)}px system-ui`; drawCtx.fillText(txt, pt.x, pt.y); drawCtx.restore(); saveGuildCanvasData(); }
      return;
    }
    spState.drawing = true; spState.startPt = pt;
    if (!["pen", "eraser", "highlighter"].includes(spState.drawTool)) {
      spState.snapshotImage = drawCtx.getImageData(0, 0, drawCanvas.width, drawCanvas.height);
    }
  });

  drawCanvas?.addEventListener("pointermove", (e) => {
    if (!spState.drawing) return;
    const pt = getDrawCoords(e), color = document.getElementById("sp-draw-color").value, size = parseInt(document.getElementById("sp-draw-size").value, 10) || 4;
    if (["pen", "eraser", "highlighter"].includes(spState.drawTool)) {
      drawStrokeSegment(spState.startPt, pt, color, size, spState.drawTool);
      spState.startPt = pt;
      return;
    }
    if (spState.snapshotImage) drawCtx.putImageData(spState.snapshotImage, 0, 0);
    drawCtx.save(); drawCtx.strokeStyle = color; drawCtx.lineWidth = size;
    if (spState.drawTool === "line") { drawCtx.beginPath(); drawCtx.moveTo(spState.startPt.x, spState.startPt.y); drawCtx.lineTo(pt.x, pt.y); drawCtx.stroke(); }
    else if (spState.drawTool === "arrow") drawArrow(drawCtx, spState.startPt, pt, color, size);
    else if (spState.drawTool === "rect") drawCtx.strokeRect(spState.startPt.x, spState.startPt.y, pt.x - spState.startPt.x, pt.y - spState.startPt.y);
    else if (spState.drawTool === "circle") { const r = Math.hypot(pt.x - spState.startPt.x, pt.y - spState.startPt.y); drawCtx.beginPath(); drawCtx.arc(spState.startPt.x, spState.startPt.y, r, 0, Math.PI * 2); drawCtx.stroke(); }
    drawCtx.restore();
  });

  drawCanvas?.addEventListener("pointerup", () => {
    if (!spState.drawing) return;
    spState.drawing = false; spState.snapshotImage = null; saveGuildCanvasData();
  });

  document.getElementById("sp-draw-undo-btn")?.addEventListener("click", () => {
    const prev = spState.undoStack.pop(); if (!prev || !drawCtx) return;
    spState.redoStack.push(drawCanvas.toDataURL("image/png"));
    const im = new Image(); im.onload = () => { drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height); drawCtx.drawImage(im, 0, 0); saveGuildCanvasData(); }; im.src = prev;
  });
  document.getElementById("sp-draw-redo-btn")?.addEventListener("click", () => {
    const next = spState.redoStack.pop(); if (!next || !drawCtx) return;
    spState.undoStack.push(drawCanvas.toDataURL("image/png"));
    const im = new Image(); im.onload = () => { drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height); drawCtx.drawImage(im, 0, 0); saveGuildCanvasData(); }; im.src = next;
  });
  document.getElementById("sp-draw-clear-btn")?.addEventListener("click", () => {
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId];
    pushDrawUndo(); g.drawingDataUrl = ""; g.bgRefDataUrl = ""; saveSpacesStore(s);
    drawGuildGridBackdrop(drawCtx, g.gridMode || "dot");
  });
  document.getElementById("sp-draw-save-file-btn")?.addEventListener("click", () => {
    if (!drawCanvas) return;
    const url = drawCanvas.toDataURL("image/png");
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
    if (!p) return;
    const fname = `sketch-${Date.now().toString().slice(-4)}.png`;
    p.files[fname] = url; g.drawingDataUrl = url; saveSpacesStore(s); renderSpacesWorkspace();
    alert(`Saved "${fname}" in ${p.name}. Reference it in HTML as <img src="${fname}">!`);
  });
  document.getElementById("sp-draw-dl-btn")?.addEventListener("click", () => {
    if (!drawCanvas) return;
    const { gid } = getActiveGuildBundle();
    const a = document.createElement("a"); a.href = drawCanvas.toDataURL("image/png"); a.download = `stickore-${gid}-sketch.png`; a.click();
  });

  /* =========================================================
     MODE 4: MINI KANBAN TASK BOARD (PER PROJECT)
     ========================================================= */
  function renderTasksBoard() {
    const board = document.getElementById("sp-kanban-board"); if (!board) return;
    const { proj } = getActiveGuildBundle();
    const tasks = proj.tasks || [];
    const doneCount = tasks.filter((t) => t.status === "done").length;
    const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;
    const bar = document.getElementById("sp-task-progress-fill"), txt = document.getElementById("sp-task-progress-txt");
    if (bar) bar.style.width = `${pct}%`;
    if (txt) txt.textContent = `${doneCount}/${tasks.length} complete (${pct}%)`;

    const cols = [{ id: "todo", label: "To Do" }, { id: "doing", label: "Doing" }, { id: "done", label: "Done" }];
    board.innerHTML = "";
    cols.forEach((col, cIdx) => {
      const colEl = document.createElement("div"); colEl.className = "sp-kanban-col";
      colEl.innerHTML = `<div class="sp-subbar" style="padding:7px 10px;"><strong>${col.label}</strong><span class="muted small">${tasks.filter((t) => t.status === col.id).length}</span></div>`;
      const list = document.createElement("div"); list.className = "layers-list";
      tasks.filter((t) => t.status === col.id).forEach((t) => {
        const card = document.createElement("div"); card.className = "hub-card";
        card.style.padding = "10px";
        card.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;"><span class="official-badge">${escSp((t.prio || "med").toUpperCase())}</span></div><div style="font-size:0.84rem;">${escSp(t.text)}</div>`;
        const row = document.createElement("div"); row.className = "btn-row";
        if (cIdx > 0) {
          const prev = document.createElement("button"); prev.className = "btn btn-mini"; prev.textContent = "Back";
          prev.addEventListener("click", () => moveTask(t.id, cols[cIdx - 1].id)); row.appendChild(prev);
        }
        if (cIdx < cols.length - 1) {
          const next = document.createElement("button"); next.className = "btn btn-mini active"; next.textContent = "Next";
          next.addEventListener("click", () => moveTask(t.id, cols[cIdx + 1].id)); row.appendChild(next);
        }
        const del = document.createElement("button"); del.className = "btn btn-mini btn-danger-mini"; del.innerHTML = spSvg("trash");
        del.addEventListener("click", () => deleteTask(t.id)); row.appendChild(del);
        card.appendChild(row); list.appendChild(card);
      });
      colEl.appendChild(list); board.appendChild(colEl);
    });
  }

  function moveTask(tid, status) {
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
    const t = p?.tasks.find((x) => x.id === tid); if (t) { t.status = status; saveSpacesStore(s); renderTasksBoard(); }
  }
  function deleteTask(tid) {
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
    if (p) { p.tasks = p.tasks.filter((x) => x.id !== tid); saveSpacesStore(s); renderTasksBoard(); }
  }

  document.getElementById("sp-add-task-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const inp = document.getElementById("sp-task-input"), prio = document.getElementById("sp-task-prio").value;
    const text = inp.value.trim(); if (!text) return;
    const s = getSpacesStore(), g = s.guilds[s.activeGuildId], p = g.projects.find((x) => x.id === g.activeProjectId);
    if (p) { p.tasks.unshift({ id: "t_" + Date.now(), text, status: "todo", prio }); saveSpacesStore(s); inp.value = ""; renderTasksBoard(); }
  });

  /* =========================================================
     MODE 5: PUBLISH, CHECKLIST & BUNDLE EXPORT/IMPORT
     ========================================================= */
  function exportProjectBundle() {
    const { gid, proj, doc, gData } = getActiveGuildBundle();
    const bundle = { stickoreSpaceBundle: 2, guild: gid, project: proj, doc, drawingDataUrl: gData.drawingDataUrl || "" };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    const u = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = u; a.download = `${proj.name}.stickore.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1200);
  }

  function renderPublishPane() {
    const { meta, gData, proj, doc } = getActiveGuildBundle();
    const titleInp = document.getElementById("sp-pub-title");
    if (titleInp && !titleInp.value) titleInp.value = proj.name;
    const doneTasks = (proj.tasks || []).filter((t) => t.status === "done").length;
    const totalTasks = (proj.tasks || []).length;
    const list = document.getElementById("sp-pub-assets-list");
    if (!list) return;
    list.innerHTML = `
      <div class="layer-row"><span><strong>Guild Space:</strong> ${escSp(meta.name)}</span></div>
      <div class="layer-row"><span><strong>Project Files:</strong> ${Object.keys(proj.files).length} (${escSp(Object.keys(proj.files).join(", "))})</span></div>
      <div class="layer-row"><span><strong>Snapshots:</strong> ${(proj.snapshots || []).length} saved checkpoints</span></div>
      <div class="layer-row"><span><strong>Notebook Docs:</strong> ${gData.docs.length} (Active: ${escSp(doc.title || "Untitled")})</span></div>
      <div class="layer-row"><span><strong>Tasks Done:</strong> ${doneTasks}/${totalTasks}</span></div>
      <div class="layer-row"><span><strong>Whiteboard Sketch:</strong> ${gData.drawingDataUrl ? "Saved" : "Blank"}</span></div>
    `;
  }

  document.getElementById("sp-export-html-btn")?.addEventListener("click", () => {
    const { proj } = getActiveGuildBundle();
    const blob = new Blob([buildCombinedHtml(proj)], { type: "text/html" });
    const u = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = u; a.download = `${proj.name}.html`; a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1200);
  });
  document.getElementById("sp-export-bundle-btn")?.addEventListener("click", exportProjectBundle);
  document.getElementById("sp-import-bundle-input")?.addEventListener("change", (e) => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = (ev) => {
      try {
        const b = JSON.parse(ev.target.result);
        if (!b?.project?.files) { alert("Invalid .stickore.json bundle."); return; }
        const s = getSpacesStore(), gid = GUILD_META[b.guild] ? b.guild : s.activeGuildId;
        const pId = "proj_" + Date.now();
        s.activeGuildId = gid;
        s.guilds[gid].projects.unshift({
          id: pId,
          name: String(b.project.name || "imported-project").replace(/[^a-z0-9_-]/gi, "-"),
          files: b.project.files,
          snapshots: Array.isArray(b.project.snapshots) ? b.project.snapshots : [],
          tasks: Array.isArray(b.project.tasks) ? b.project.tasks : [],
        });
        s.guilds[gid].activeProjectId = pId;
        s.guilds[gid].activeFile = Object.keys(b.project.files)[0] || "index.html";
        if (b.drawingDataUrl) s.guilds[gid].drawingDataUrl = safeImgSp(b.drawingDataUrl);
        saveSpacesStore(s); renderSpacesWorkspace();
        alert("Project bundle imported!");
      } catch { alert("Could not read bundle JSON."); }
    };
    r.readAsText(f); e.target.value = "";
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
    alert(`Published "${title}" to Marketplace.`);
    showView("sellers"); document.querySelector('[data-market-part="others"]')?.click();
  });
  document.getElementById("sp-pub-doc-btn")?.addEventListener("click", () => {
    if (typeof window.getHubData !== "function") return;
    const { gid, meta, doc } = getActiveGuildBundle();
    const h = window.getHubData();
    h.articles.unshift({ id: uid("art_"), journal: `${meta.name} Journal`, title: doc.title || "Guild Draft", author: state.user, guild: gid, topic: "Journal", access: "free", price: 0, previewPct: 1, guildOnly: false, likes: 0, body: doc.body || "" });
    window.saveHubData(h);
    alert("Published your Guild Document to Newsstand."); showView("newsstand");
  });
  document.getElementById("sp-pub-art-btn")?.addEventListener("click", () => {
    const { gid, gData, proj } = getActiveGuildBundle();
    const rawUrl = gData.drawingDataUrl || (drawCanvas ? drawCanvas.toDataURL("image/png") : "");
    const imgUrl = safeImgSp(rawUrl);
    if (!imgUrl) { alert("Draw something on the Guild Whiteboard first."); return; }
    const title = document.getElementById("sp-pub-title").value.trim() || `${proj.name} Sketch`;
    const price = Math.max(0, parseInt(document.getElementById("sp-pub-price").value, 10) || 0);
    const p = getPlatformData();
    p.marketItems.unshift({ id: uid("mkt_"), title, category: "Design", guild: gid, seller: state.user, price, maxCopies: 0, remaining: 0, hash: uid("h_"), imgSrc: imgUrl });
    savePlatformData(p);
    alert(`Published sketch "${title}" to Marketplace.`);
    showView("sellers"); document.querySelector('[data-market-part="designs"]')?.click();
  });
  document.getElementById("sp-share-srv-btn")?.addEventListener("click", () => {
    if (typeof window.getServersData !== "function") return;
    const { gid, gData, proj, doc } = getActiveGuildBundle();
    const sd = window.getServersData(), srv = sd.servers.find((x) => x.guild === gid) || sd.servers[0];
    if (!srv) return;
    sd.messages.push({
      id: uid("m_"), serverId: srv.id, channelId: "wip-critique",
      author: state.user, role: "Guild Builder",
      text: `Shared from Guild Space [${proj.name}]: ${document.getElementById("sp-pub-desc").value.trim() || doc.title || "Check out my latest WIP."}`,
      imgSrc: safeImgSp(gData.drawingDataUrl), pinned: false, forkedFrom: null,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), replies: [],
    });
    window.saveServersData(sd); window.openSpecificGuildServer(srv.id);
  });

  window.openGuildSpace = function (guildId) {
    const s = getSpacesStore(); if (GUILD_META[guildId]) s.activeGuildId = guildId;
    saveSpacesStore(s); showView("spaces");
  };
  window.onSpacesViewOpen = renderSpacesWorkspace;
})();
