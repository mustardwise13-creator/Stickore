/* =========================================================
   tools.js — "My Space" Collapsible 2-Column Micro-Tools
   ========================================================= */

const STORAGE_FAV_TOOLS_KEY = "stickore_fav_tools_v1";

function toolSvg(name) {
  if (typeof window.uiIcon === "function") return window.uiIcon(name);
  return `<svg class="ui-ico" aria-hidden="true"><use href="#ico-${name}"></use></svg>`;
}

const TOOL_CAT_LABELS = {
  images: "Images & Scale",
  text: "Text & Docs",
  developer: "Developer",
  design: "Design",
  utilities: "Utilities",
};

const TOOLS_CATALOG = [
  { id: "handscale", cat: "images", icon: "ruler", featured: true, name: "HandScale Mapper & Object Studio", desc: "Calibrate your hand, scan depth, measure real objects, draw figures, fit stickers & export true 1cm gridded PNGs." },
  { id: "compress",  cat: "images", icon: "image", name: "Image Compressor", desc: "Shrink PNG/JPEG/WebP size locally." },
  { id: "convert",   cat: "images", icon: "layers", name: "Image Converter", desc: "Convert PNG / JPEG / WebP." },
  { id: "resize",    cat: "images", icon: "ruler", name: "Image Resizer", desc: "Resize by px with aspect lock." },
  { id: "img2pdf",   cat: "images", icon: "file", name: "Image to PDF", desc: "Print/save any image to PDF." },
  { id: "crop",      cat: "images", icon: "image", name: "Square Cropper", desc: "Center-crop image to 1:1 PNG." },
  { id: "grayscale", cat: "images", icon: "palette", name: "Grayscale Filter", desc: "Convert photo to B&W locally." },
  { id: "invert",    cat: "images", icon: "palette", name: "Invert Colors", desc: "Create negative RGB filter." },
  { id: "flip",      cat: "images", icon: "layers", name: "Mirror / Flip", desc: "Flip image horizontal or vertical." },
  { id: "rotate90",  cat: "images", icon: "layers", name: "Rotate Image", desc: "Rotate photo 90°, 180°, or 270°." },
  { id: "pixelate",  cat: "images", icon: "image", name: "Pixel Art Filter", desc: "Turn any photo into 8-bit pixels." },
  { id: "imginfo",   cat: "images", icon: "file", name: "Image Inspector", desc: "Check W×H, ratio, MP & KB." },

  { id: "wordcount", cat: "text", icon: "chart", name: "Word Counter", desc: "Words, chars, sentences & read time." },
  { id: "markdown",  cat: "text", icon: "pen", name: "Markdown Editor", desc: "Live preview & .md download." },
  { id: "textclean", cat: "text", icon: "file", name: "Text Cleaner", desc: "Deduplicate, trim & sort A-Z." },
  { id: "caseconv",  cat: "text", icon: "pen", name: "Case Converter", desc: "UPPER, lower, Title, camelCase." },
  { id: "slugify",   cat: "text", icon: "code", name: "URL Slug Maker", desc: "Turn titles into clean URL slugs." },
  { id: "reverse",   cat: "text", icon: "file", name: "Text Reverser", desc: "Reverse characters or lines." },
  { id: "lorem",     cat: "text", icon: "file", name: "Lorem Ipsum Gen", desc: "Generate clean placeholder text." },
  { id: "diff",      cat: "text", icon: "layers", name: "Line Diff Checker", desc: "Compare two texts line by line." },
  { id: "extract",   cat: "text", icon: "news", name: "Email/URL Extractor", desc: "Pull emails & links from text." },
  { id: "findrep",   cat: "text", icon: "pen", name: "Find & Replace", desc: "Bulk replace words in text." },
  { id: "morse",     cat: "text", icon: "zap", name: "Morse Translator", desc: "Convert Text to Morse Code." },
  { id: "binary",    cat: "text", icon: "code", name: "Text / Binary", desc: "Convert text to 8-bit binary." },
  { id: "csvtable",  cat: "text", icon: "file", name: "CSV to MD Table", desc: "Convert CSV into Markdown table." },

  { id: "json",      cat: "developer", icon: "code", name: "JSON Formatter", desc: "Validate, format & minify JSON." },
  { id: "regex",     cat: "developer", icon: "code", name: "Regex Tester", desc: "Test JS regex patterns live." },
  { id: "base64",    cat: "developer", icon: "lock", name: "Base64 & URL", desc: "Encode/decode Base64 & URLs." },
  { id: "hash",      cat: "developer", icon: "shield", name: "SHA-256 Hasher", desc: "Generate SHA-256 hashes." },
  { id: "uuid",      cat: "developer", icon: "code", name: "UUID Generator", desc: "Generate v4 UUIDs in bulk." },
  { id: "jwt",       cat: "developer", icon: "lock", name: "JWT Decoder", desc: "Inspect JWT header & payload." },
  { id: "timestamp", cat: "developer", icon: "chart", name: "Unix Timestamp", desc: "Convert Unix time & ISO date." },
  { id: "htmlent",   cat: "developer", icon: "code", name: "HTML Escaper", desc: "Escape/unescape HTML entities." },
  { id: "cssmin",    cat: "developer", icon: "code", name: "CSS Minifier", desc: "Strip CSS comments & spaces." },
  { id: "sqlfmt",    cat: "developer", icon: "layers", name: "SQL Formatter", desc: "Format SQL clauses cleanly." },
  { id: "numbase",   cat: "developer", icon: "code", name: "Base Converter", desc: "Dec / Hex / Bin / Octal." },
  { id: "chmod",     cat: "developer", icon: "shield", name: "Chmod Calculator", desc: "Calculate Linux 755/644 codes." },
  { id: "cron",      cat: "developer", icon: "zap", name: "Cron Explainer", desc: "Decode common cron schedules." },
  { id: "httpstat",  cat: "developer", icon: "code", name: "HTTP Statuses", desc: "Lookup 2xx/3xx/4xx/5xx codes." },
  { id: "semver",    cat: "developer", icon: "rocket", name: "SemVer Bumper", desc: "Bump Major/Minor/Patch tags." },
  { id: "gitignore", cat: "developer", icon: "file", name: ".gitignore Gen", desc: "Ready templates for repos." },

  { id: "colors",    cat: "design", icon: "palette", name: "Color Converter", desc: "HEX / RGB / HSL picker." },
  { id: "gradient",  cat: "design", icon: "palette", name: "Gradient Studio", desc: "Linear gradient CSS builder." },
  { id: "badge",     cat: "design", icon: "sparkle", name: "SVG Badge Maker", desc: "Download crisp status badges." },
  { id: "palette",   cat: "design", icon: "palette", name: "5-Color Harmony", desc: "Build matching color palettes." },
  { id: "contrast",  cat: "design", icon: "sparkle", name: "Contrast Checker", desc: "WCAG AA/AAA ratio checker." },
  { id: "shadow",    cat: "design", icon: "layers", name: "Box-Shadow Studio", desc: "Visual CSS shadow generator." },
  { id: "radius",    cat: "design", icon: "layers", name: "Squircle Radius", desc: "4-corner border-radius builder." },
  { id: "glassgen",  cat: "design", icon: "layers", name: "Glass CSS", desc: "Backdrop-blur glass generator." },
  { id: "aspect",    cat: "design", icon: "ruler", name: "Aspect Ratio Calc", desc: "Compute 16:9, 9:16, 4:3 sizes." },
  { id: "pxrem",     cat: "design", icon: "ruler", name: "PX / REM Calc", desc: "Convert CSS px and rem units." },
  { id: "svgcircle", cat: "design", icon: "sparkle", name: "SVG Avatar Maker", desc: "Export crisp SVG monogram icon." },
  { id: "favicon",   cat: "design", icon: "star", name: "Badge Favicon", desc: "Turn a short tag into an icon." },
  { id: "typeclamp", cat: "design", icon: "pen", name: "Fluid Clamp() Gen", desc: "Responsive CSS clamp() font." },
  { id: "imgcolors", cat: "design", icon: "image", name: "Image Palette", desc: "Extract top colors from photo." },

  { id: "units",     cat: "utilities", icon: "ruler", name: "Unit Converter", desc: "Length, weight & temperature." },
  { id: "invoice",   cat: "utilities", icon: "file", name: "Invoice Maker", desc: "Create & print PDF receipts." },
  { id: "password",  cat: "utilities", icon: "lock", name: "Password Gen", desc: "Strong random password maker." },
  { id: "age",       cat: "utilities", icon: "chart", name: "Exact Age Calc", desc: "Years, days & next birthday." },
  { id: "percent",   cat: "utilities", icon: "chart", name: "Percentage Calc", desc: "X% of Y & % change math." },
  { id: "bmi",       cat: "utilities", icon: "chart", name: "BMI Calculator", desc: "Check BMI & healthy weight." },
  { id: "discount",  cat: "utilities", icon: "bag", name: "Discount Calc", desc: "Final price & total saved." },
  { id: "margin",    cat: "utilities", icon: "chart", name: "30% Tax Split Calc", desc: "Preview Creator 70% vs 30%." },
  { id: "splitbill", cat: "utilities", icon: "chart", name: "Bill Splitter", desc: "Split group total + tip %." },
  { id: "pomodoro",  cat: "utilities", icon: "zap", name: "Pomodoro Timer", desc: "25m focus / 5m break timer." },
  { id: "stopwatch", cat: "utilities", icon: "zap", name: "Stopwatch & Laps", desc: "Live timer with lap log." },
  { id: "dice",      cat: "utilities", icon: "sparkle", name: "Dice & Coin Roller", desc: "Flip coin, roll D6/D20 or pick." },
  { id: "roman",     cat: "utilities", icon: "pen", name: "Roman Numerals", desc: "Convert numbers to Roman." },
  { id: "typing",    cat: "utilities", icon: "code", name: "WPM Typing Test", desc: "30-sec speed & accuracy test." },
];

let activeToolCat = "all", activeToolSearch = "", activeTimerInterval = null;

function escToolHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

window.buildConfusedEmptyState = function (queryText, onReset) {
  const wrap = document.createElement("div");
  wrap.className = "confused-box";
  wrap.innerHTML = `
    <div class="confused-stage">
      <span class="q-mark q1">?</span>
      <span class="q-mark q2">?</span>
      <span class="q-mark q3">?</span>
      <div class="confused-face">
        <svg viewBox="0 0 100 100" class="confused-svg" aria-hidden="true">
          <rect x="10" y="14" width="80" height="76" rx="22" fill="#18181b" stroke="#60a5fa" stroke-width="4"/>
          <circle cx="36" cy="48" r="6" fill="#fff"/>
          <circle cx="64" cy="45" r="8" fill="#fff"/>
          <circle cx="37" cy="48" r="2.5" fill="#090d16"/>
          <circle cx="65" cy="44" r="3" fill="#090d16"/>
          <path d="M 28 36 Q 36 31 44 36" stroke="#93c5fd" stroke-width="3" fill="none" stroke-linecap="round"/>
          <path d="M 55 32 Q 64 27 72 34" stroke="#93c5fd" stroke-width="3" fill="none" stroke-linecap="round"/>
          <path d="M 38 69 Q 45 64 52 69 T 64 68" stroke="#ffd60a" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        </svg>
      </div>
    </div>
    <strong>No matching results</strong>
    <p class="muted small">Nothing matched <b>"${escToolHtml(queryText || "this filter")}"</b>. Try another keyword or Guild.</p>
  `;
  if (onReset) {
    const btn = document.createElement("button");
    btn.className = "btn btn-secondary";
    btn.textContent = "Show All";
    btn.addEventListener("click", onReset);
    wrap.appendChild(btn);
  }
  return wrap;
};

function getFavTools() {
  try { return JSON.parse(storeGet(STORAGE_FAV_TOOLS_KEY)) || ["handscale", "compress", "json"]; }
  catch { return ["handscale", "compress", "json"]; }
}
function toggleFavTool(id) {
  let f = getFavTools();
  f = f.includes(id) ? f.filter((x) => x !== id) : [...f, id];
  storeSet(STORAGE_FAV_TOOLS_KEY, JSON.stringify(f));
  renderToolsGrid();
}

function buildToolCard(tool, favs) {
  const isFav = favs.includes(tool.id);
  const card = document.createElement("div");
  card.className = "jk-tool-card" + (tool.featured ? " jk-tool-featured" : "");
  card.innerHTML = `
    <div>
      <div class="jk-tool-top">
        <span class="jk-tool-ico">${toolSvg(tool.icon)}</span>
        <div style="display:flex;align-items:center;gap:6px;">
          <span class="jk-tool-cat">${tool.featured ? "Featured" : escToolHtml(tool.cat)}</span>
          <button type="button" class="jk-fav-btn ${isFav ? "on" : ""}" title="Favorite">${toolSvg("star")}</button>
        </div>
      </div>
      <h3 style="margin:8px 0 4px; font-size:0.9rem;">${escToolHtml(tool.name)}</h3>
      <p class="muted small">${escToolHtml(tool.desc)}</p>
    </div>
    <button type="button" class="btn btn-secondary btn-full open-tool-btn">${tool.featured ? "Open Studio" : "Open"}</button>
  `;
  card.querySelector(".jk-fav-btn").addEventListener("click", (e) => { e.stopPropagation(); toggleFavTool(tool.id); });
  card.querySelector(".open-tool-btn").addEventListener("click", () => openMicroTool(tool.id));
  return card;
}

function renderToolsGrid() {
  const container = document.getElementById("tools-grid");
  if (!container) return;
  container.innerHTML = "";
  const favs = getFavTools(), q = activeToolSearch.trim().toLowerCase();
  const filtered = TOOLS_CATALOG.filter((t) => {
    const mc = activeToolCat === "all" || (activeToolCat === "favorites" ? favs.includes(t.id) : t.cat === activeToolCat);
    const mq = !q || t.name.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q) || t.cat.toLowerCase().includes(q);
    return mc && mq;
  });

  if (!filtered.length) {
    const flat = document.createElement("div");
    flat.className = "jk-tools-grid";
    flat.appendChild(window.buildConfusedEmptyState(q || activeToolCat, () => {
      activeToolSearch = ""; activeToolCat = "all";
      if (toolSearchInput) toolSearchInput.value = "";
      document.querySelectorAll("[data-tool-cat]").forEach((b) => b.classList.toggle("active", b.dataset.toolCat === "all"));
      renderToolsGrid();
    }));
    container.appendChild(flat);
    return;
  }

  // When showing "All" without a search query, group into collapsible categories
  if (activeToolCat === "all" && !q) {
    const isPhone = window.innerWidth <= 768;
    Object.keys(TOOL_CAT_LABELS).forEach((catKey, idx) => {
      const groupItems = filtered.filter((t) => t.cat === catKey);
      if (!groupItems.length) return;
      const details = document.createElement("details");
      details.className = "tool-cat-group";
      if (!isPhone || idx === 0) details.open = true;

      const summary = document.createElement("summary");
      summary.className = "tool-cat-summary";
      summary.innerHTML = `<span>${escToolHtml(TOOL_CAT_LABELS[catKey])} <small class="muted">(${groupItems.length})</small></span><span class="tool-cat-chevron">${toolSvg("chevron")}</span>`;

      const grid = document.createElement("div");
      grid.className = "jk-tools-grid";
      groupItems.forEach((t) => grid.appendChild(buildToolCard(t, favs)));

      details.append(summary, grid);
      container.appendChild(details);
    });
    return;
  }

  const grid = document.createElement("div");
  grid.className = "jk-tools-grid";
  filtered.forEach((t) => grid.appendChild(buildToolCard(t, favs)));
  container.appendChild(grid);
}

document.querySelectorAll("[data-tool-cat]").forEach((btn) => {
  btn.addEventListener("click", () => {
    activeToolCat = btn.dataset.toolCat;
    document.querySelectorAll("[data-tool-cat]").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active"); renderToolsGrid();
  });
});

const toolSearchInput = document.getElementById("tool-search-input");
if (toolSearchInput) {
  toolSearchInput.addEventListener("input", (e) => {
    activeToolSearch = e.target.value;
    if (state.currentView === "myspace") renderToolsGrid();
  });
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      if (state.user && state.currentView === "myspace") {
        e.preventDefault(); toolSearchInput.focus();
      }
    }
  });
}

document.getElementById("close-tool-modal")?.addEventListener("click", () => {
  clearInterval(activeTimerInterval);
  document.getElementById("tool-runner-modal").hidden = true;
});

function loadImgFromFile(file, cb) {
  if (!file) return;
  const r = new FileReader();
  r.onload = (ev) => { const im = new Image(); im.onload = () => cb(im, file.size); im.src = ev.target.result; };
  r.readAsDataURL(file);
}
function dlUrl(url, name) { const a = document.createElement("a"); a.href = url; a.download = name; a.click(); }

function openMicroTool(id) {
  clearInterval(activeTimerInterval);
  if (id === "handscale") { showView(state.hand ? "measure" : "calibrate"); return; }
  const tool = TOOLS_CATALOG.find((t) => t.id === id);
  const modal = document.getElementById("tool-runner-modal"), body = document.getElementById("tool-modal-body");
  document.getElementById("tool-modal-title").innerHTML = `${toolSvg(tool.icon)} ${escToolHtml(tool.name)}`;
  body.innerHTML = ""; modal.hidden = false;

  if (["crop", "grayscale", "invert", "flip", "rotate90", "pixelate", "imginfo", "imgcolors"].includes(id)) {
    body.innerHTML = `<input type="file" id="tl-im-f" accept="image/*"/>${id === "flip" ? `<select id="tl-fl-d"><option value="h">Flip Horizontal</option><option value="v">Flip Vertical</option></select>` : ""}<div id="tl-im-out" class="tool-out-box">Pick an image...</div><button id="tl-im-dl" class="btn btn-primary" hidden>Download PNG</button>`;
    let outUrl = "", curIm = null, curSz = 0;
    const process = () => {
      if (!curIm) return;
      if (id === "imginfo") {
        const g = (a, b) => (b ? g(b, a % b) : a), d = g(curIm.width, curIm.height);
        document.getElementById("tl-im-out").textContent = `Dimensions: ${curIm.width} × ${curIm.height} px\nAspect: ${curIm.width / d}:${curIm.height / d}\nMegapixels: ${((curIm.width * curIm.height) / 1e6).toFixed(2)} MP\nSize: ${(curSz / 1024).toFixed(1)} KB`;
        return;
      }
      const c = document.createElement("canvas"), ctx = c.getContext("2d");
      if (id === "crop") { const s = Math.min(curIm.width, curIm.height); c.width = s; c.height = s; ctx.drawImage(curIm, (curIm.width - s) / 2, (curIm.height - s) / 2, s, s, 0, 0, s, s); }
      else if (id === "rotate90") { c.width = curIm.height; c.height = curIm.width; ctx.translate(c.width / 2, c.height / 2); ctx.rotate(Math.PI / 2); ctx.drawImage(curIm, -curIm.width / 2, -curIm.height / 2); }
      else {
        c.width = curIm.width; c.height = curIm.height;
        if (id === "grayscale") ctx.filter = "grayscale(100%)";
        if (id === "invert") ctx.filter = "invert(100%)";
        if (id === "flip") { const dir = document.getElementById("tl-fl-d").value; ctx.translate(dir === "h" ? c.width : 0, dir === "v" ? c.height : 0); ctx.scale(dir === "h" ? -1 : 1, dir === "v" ? -1 : 1); }
        ctx.drawImage(curIm, 0, 0);
        if (id === "pixelate") { const s = 24, t = document.createElement("canvas"); t.width = s; t.height = Math.max(1, Math.round((s * curIm.height) / curIm.width)); t.getContext("2d").drawImage(curIm, 0, 0, t.width, t.height); ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, c.width, c.height); ctx.drawImage(t, 0, 0, c.width, c.height); }
        if (id === "imgcolors") {
          const px = ctx.getImageData(0, 0, Math.min(64, c.width), Math.min(64, c.height)).data, cols = new Set();
          for (let i = 0; i < px.length; i += 16) cols.add("#" + [px[i], px[i + 1], px[i + 2]].map((v) => (v & 0xe0).toString(16).padStart(2, "0")).join(""));
          document.getElementById("tl-im-out").innerHTML = [...cols].slice(0, 6).map((h) => `<span style="display:inline-block;padding:4px 8px;margin:3px;border-radius:6px;background:${escToolHtml(h)};color:#fff;text-shadow:0 1px 2px #000;">${escToolHtml(h)}</span>`).join(""); return;
        }
      }
      outUrl = c.toDataURL("image/png");
      document.getElementById("tl-im-out").innerHTML = `<img src="${escToolHtml(outUrl)}" style="max-height:180px;border-radius:8px;"/>`;
      document.getElementById("tl-im-dl").hidden = false;
    };
    document.getElementById("tl-im-f").addEventListener("change", (e) => loadImgFromFile(e.target.files[0], (im, sz) => { curIm = im; curSz = sz; process(); }));
    if (id === "flip") document.getElementById("tl-fl-d").addEventListener("change", process);
    document.getElementById("tl-im-dl").addEventListener("click", () => dlUrl(outUrl, `stickore-${id}.png`));
    return;
  }

  if (id === "compress") {
    body.innerHTML = `<input type="file" id="tl-comp-file" accept="image/*" /><label class="small">Quality (<span id="tl-comp-qval">75</span>%)<input type="range" id="tl-comp-q" min="10" max="100" value="75" /></label><div id="tl-comp-info" class="status-item">Pick an image.</div><button id="tl-comp-dl" class="btn btn-primary" disabled>Download JPEG</button>`;
    let im = null, sz = 0, url = "";
    const run = () => { if (!im) return; const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; c.getContext("2d").drawImage(im, 0, 0); url = c.toDataURL("image/jpeg", document.getElementById("tl-comp-q").value / 100); document.getElementById("tl-comp-info").textContent = `${(sz / 1024).toFixed(1)} KB -> ${(Math.round((url.length - 23) * 0.75) / 1024).toFixed(1)} KB`; document.getElementById("tl-comp-dl").disabled = false; };
    document.getElementById("tl-comp-file").addEventListener("change", (e) => loadImgFromFile(e.target.files[0], (i, s) => { im = i; sz = s; run(); }));
    document.getElementById("tl-comp-q").addEventListener("input", (e) => { document.getElementById("tl-comp-qval").textContent = e.target.value; run(); });
    document.getElementById("tl-comp-dl").addEventListener("click", () => dlUrl(url, "compressed.jpg"));
    return;
  }
  if (id === "convert") {
    body.innerHTML = `<input type="file" id="tl-cv-f" accept="image/*"/><select id="tl-cv-fmt"><option value="image/png">PNG</option><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option></select><button id="tl-cv-go" class="btn btn-primary" disabled>Convert &amp; Download</button>`;
    let im = null; document.getElementById("tl-cv-f").addEventListener("change", (e) => loadImgFromFile(e.target.files[0], (i) => { im = i; document.getElementById("tl-cv-go").disabled = false; }));
    document.getElementById("tl-cv-go").addEventListener("click", () => { const f = document.getElementById("tl-cv-fmt").value, c = document.createElement("canvas"); c.width = im.width; c.height = im.height; c.getContext("2d").drawImage(im, 0, 0); dlUrl(c.toDataURL(f, 0.92), `converted.${f.split("/")[1]}`); });
    return;
  }
  if (id === "resize") {
    body.innerHTML = `<input type="file" id="tl-rs-f" accept="image/*"/><div class="btn-row"><input type="number" id="tl-rs-w" value="800"/><input type="number" id="tl-rs-h" value="600"/></div><label class="checkbox-row"><input type="checkbox" id="tl-rs-lk" checked/><span>Keep ratio</span></label><button id="tl-rs-go" class="btn btn-primary" disabled>Resize &amp; Download</button>`;
    let im = null, rat = 1; document.getElementById("tl-rs-f").addEventListener("change", (e) => loadImgFromFile(e.target.files[0], (i) => { im = i; rat = i.width / i.height; document.getElementById("tl-rs-w").value = i.width; document.getElementById("tl-rs-h").value = i.height; document.getElementById("tl-rs-go").disabled = false; }));
    document.getElementById("tl-rs-w").addEventListener("input", (e) => { if (document.getElementById("tl-rs-lk").checked && im) document.getElementById("tl-rs-h").value = Math.round(e.target.value / rat); });
    document.getElementById("tl-rs-go").addEventListener("click", () => { const w = +document.getElementById("tl-rs-w").value, h = +document.getElementById("tl-rs-h").value, c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").drawImage(im, 0, 0, w, h); dlUrl(c.toDataURL("image/png"), `resized-${w}x${h}.png`); });
    return;
  }
  if (id === "img2pdf") {
    body.innerHTML = `<input type="file" id="tl-p-f" accept="image/*"/><button id="tl-p-g" class="btn btn-primary" disabled>Open Print-to-PDF</button>`;
    let src = ""; document.getElementById("tl-p-f").addEventListener("change", (e) => loadImgFromFile(e.target.files[0], (i) => { src = i.src; document.getElementById("tl-p-g").disabled = false; }));
    document.getElementById("tl-p-g").addEventListener("click", () => {
      const safe = typeof window.safeImgUrl === "function" ? window.safeImgUrl(src) : "";
      if (!safe) return;
      const w = window.open("", "_blank");
      w.document.write(`<html><body style="margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;"><img src="${escToolHtml(safe)}" style="max-width:96%;max-height:96vh;" onload="window.print()"/></body></html>`);
    });
    return;
  }

  if (["wordcount", "caseconv", "slugify", "reverse", "extract", "morse", "binary", "csvtable", "htmlent", "cssmin", "sqlfmt", "base64", "hash"].includes(id)) {
    const MORSE = { a:".-",b:"-...",c:"-.-.",d:"-..",e:".",f:"..-.",g:"--.",h:"....",i:"..",j:".---",k:"-.-",l:".-..",m:"--",n:"-.",o:"---",p:".--.",q:"--.-",r:".-.",s:"...",t:"-",u:"..-",v:"...-",w:".--",x:"-..-",y:"-.--",z:"--..",1:".----",2:"..---",3:"...--",4:"....-",5:".....",6:"-....",7:"--...",8:"---..",9:"----.",0:"-----"," ":"/" };
    body.innerHTML = `<textarea id="tl-tx-in" rows="5" placeholder="Type or paste here..."></textarea><div class="btn-row" id="tl-tx-btns"></div><div id="tl-tx-out" class="tool-out-box"></div>`;
    const inp = document.getElementById("tl-tx-in"), out = document.getElementById("tl-tx-out"), btns = document.getElementById("tl-tx-btns");
    const addBtn = (lbl, fn) => { const b = document.createElement("button"); b.className = "btn btn-secondary"; b.textContent = lbl; b.addEventListener("click", fn); btns.appendChild(b); };
    if (id === "wordcount") { inp.addEventListener("input", () => { const t = inp.value, w = t.trim() ? t.trim().split(/\s+/).length : 0; out.textContent = `Words: ${w} | Chars: ${t.length} | Read: ${Math.max(1, Math.ceil(w / 200))}m`; }); }
    else if (id === "caseconv") { addBtn("UPPER", () => (out.textContent = inp.value.toUpperCase())); addBtn("lower", () => (out.textContent = inp.value.toLowerCase())); addBtn("Title", () => (out.textContent = inp.value.replace(/\b\w/g, (c) => c.toUpperCase()))); addBtn("camelCase", () => (out.textContent = inp.value.toLowerCase().replace(/[^a-zA-Z0-9]+(.)/g, (_, c) => c.toUpperCase()))); }
    else if (id === "slugify") { inp.addEventListener("input", () => (out.textContent = inp.value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""))); }
    else if (id === "reverse") { addBtn("Reverse Chars", () => (out.textContent = [...inp.value].reverse().join(""))); addBtn("Reverse Lines", () => (out.textContent = inp.value.split("\n").reverse().join("\n"))); }
    else if (id === "extract") { inp.addEventListener("input", () => { const em = inp.value.match(/[^\s@]+@[^\s@]+\.[^\s@]+/g) || [], ur = inp.value.match(/https?:\/\/[^\s]+/g) || []; out.textContent = `Emails: ${em.join(", ") || "None"}\nURLs: ${ur.join(", ") || "None"}`; }); }
    else if (id === "morse") { inp.addEventListener("input", () => (out.textContent = [...inp.value.toLowerCase()].map((c) => MORSE[c] || c).join(" "))); }
    else if (id === "binary") { addBtn("To Binary", () => (out.textContent = [...inp.value].map((c) => c.charCodeAt(0).toString(2).padStart(8, "0")).join(" "))); addBtn("To Text", () => (out.textContent = inp.value.trim().split(/\s+/).map((b) => String.fromCharCode(parseInt(b, 2) || 0)).join(""))); }
    else if (id === "csvtable") { inp.value = "Name,Role,Crowns\nAlex,Maker,1000\nMaya,Artist,450"; const run = () => { const r = inp.value.trim().split("\n").map((l) => l.split(",")); if (!r.length) return; out.textContent = [ "| " + r[0].join(" | ") + " |", "| " + r[0].map(() => "---").join(" | ") + " |", ...r.slice(1).map((x) => "| " + x.join(" | ") + " |") ].join("\n"); }; inp.addEventListener("input", run); run(); }
    else if (id === "htmlent") { addBtn("Escape", () => (out.textContent = escToolHtml(inp.value))); addBtn("Unescape", () => { const t = document.createElement("textarea"); t.innerHTML = inp.value; out.textContent = t.value; }); }
    else if (id === "cssmin") { inp.addEventListener("input", () => (out.textContent = inp.value.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/\s*([{}:;,])\s*/g, "$1").trim())); }
    else if (id === "sqlfmt") { inp.addEventListener("input", () => (out.textContent = inp.value.replace(/\b(SELECT|FROM|WHERE|ORDER BY|GROUP BY|INSERT INTO|VALUES|UPDATE|SET)\b/gi, (m) => "\n" + m.toUpperCase()).trim())); }
    else if (id === "base64") { addBtn("B64 Encode", () => (out.textContent = btoa(unescape(encodeURIComponent(inp.value))))); addBtn("B64 Decode", () => { try { out.textContent = decodeURIComponent(escape(atob(inp.value))); } catch { out.textContent = "Invalid Base64"; } }); addBtn("URL Encode", () => (out.textContent = encodeURIComponent(inp.value))); }
    else if (id === "hash") { addBtn("SHA-256", async () => { if (crypto?.subtle) { const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(inp.value)); out.textContent = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join(""); } else out.textContent = "Use HTTPS for Web Crypto."; }); }
    return;
  }

  if (id === "markdown") {
    body.innerHTML = `<textarea id="tl-md-in" rows="5"># Hello stickore!</textarea><div id="tl-md-out" class="reader-body"></div><button id="tl-md-dl" class="btn btn-secondary">Download .md</button>`;
    const up = () => { document.getElementById("tl-md-out").innerHTML = escToolHtml(document.getElementById("tl-md-in").value).replace(/^# (.*)$/gm, "<h1>$1</h1>").replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>").replace(/`(.*?)`/g, "<code>$1</code>"); };
    document.getElementById("tl-md-in").addEventListener("input", up); up();
    document.getElementById("tl-md-dl").addEventListener("click", () => dlUrl("data:text/markdown;charset=utf-8," + encodeURIComponent(document.getElementById("tl-md-in").value), "notes.md"));
  } else if (id === "textclean") {
    body.innerHTML = `<textarea id="tl-tc-in" rows="5"></textarea><div class="btn-row"><button class="btn btn-secondary" id="tc-d">Dedupe</button><button class="btn btn-secondary" id="tc-s">Sort A-Z</button><button class="btn btn-secondary" id="tc-t">Trim</button></div>`;
    const b = document.getElementById("tl-tc-in");
    document.getElementById("tc-d").onclick = () => (b.value = [...new Set(b.value.split("\n"))].join("\n"));
    document.getElementById("tc-s").onclick = () => (b.value = b.value.split("\n").sort().join("\n"));
    document.getElementById("tc-t").onclick = () => (b.value = b.value.split("\n").map((l) => l.trim()).filter(Boolean).join("\n"));
  } else if (id === "lorem") {
    body.innerHTML = `<div class="btn-row"><input type="number" id="lr-n" value="2" min="1" max="8"/><button class="btn btn-primary" id="lr-g">Generate</button></div><div id="lr-o" class="tool-out-box"></div>`;
    const p = "Creative builders craft tools, share knowledge, and grow together inside open guilds.";
    const g = () => (document.getElementById("lr-o").textContent = Array.from({ length: Math.min(8, +document.getElementById("lr-n").value || 2) }, () => p).join("\n\n"));
    document.getElementById("lr-g").onclick = g; g();
  } else if (id === "diff") {
    body.innerHTML = `<div class="btn-row"><textarea id="df-a" rows="4" placeholder="Text A"></textarea><textarea id="df-b" rows="4" placeholder="Text B"></textarea></div><button class="btn btn-primary" id="df-g">Compare Lines</button><div id="df-o" class="tool-out-box"></div>`;
    document.getElementById("df-g").onclick = () => {
      const a = document.getElementById("df-a").value.split("\n"), b = document.getElementById("df-b").value.split("\n");
      document.getElementById("df-o").textContent = Array.from({ length: Math.max(a.length, b.length) }, (_, i) => a[i] === b[i] ? `  ${a[i] || ""}` : `- ${a[i] || ""}\n+ ${b[i] || ""}`).join("\n");
    };
  } else if (id === "findrep") {
    body.innerHTML = `<div class="btn-row"><input id="fr-f" placeholder="Find"/><input id="fr-r" placeholder="Replace"/></div><textarea id="fr-t" rows="4"></textarea><button class="btn btn-primary" id="fr-g">Replace All</button>`;
    document.getElementById("fr-g").onclick = () => { const t = document.getElementById("fr-t"); t.value = t.value.split(document.getElementById("fr-f").value).join(document.getElementById("fr-r").value); };
  } else if (id === "json") {
    body.innerHTML = `<textarea id="js-i" rows="5">{"stickore":true}</textarea><div class="btn-row"><button class="btn btn-primary" id="js-f">Format</button><button class="btn btn-secondary" id="js-m">Minify</button></div><div id="js-o" class="tool-out-box"></div>`;
    const r = (s) => { try { document.getElementById("js-o").textContent = JSON.stringify(JSON.parse(document.getElementById("js-i").value), null, s); } catch (e) { document.getElementById("js-o").textContent = "Error: " + e.message; } };
    document.getElementById("js-f").onclick = () => r(2); document.getElementById("js-m").onclick = () => r(0); r(2);
  } else if (id === "regex") {
    body.innerHTML = `<div class="btn-row"><input id="rx-p" value="\\b\\w{5}\\b" style="flex:3;"/><input id="rx-f" value="g" style="flex:1;"/></div><textarea id="rx-t" rows="3">stickore tools work fast!</textarea><div id="rx-o" class="tool-out-box"></div>`;
    const t = () => { try { const m = document.getElementById("rx-t").value.match(new RegExp(document.getElementById("rx-p").value, document.getElementById("rx-f").value)) || []; document.getElementById("rx-o").textContent = `Matches (${m.length}): ${m.join(", ")}`; } catch (e) { document.getElementById("rx-o").textContent = "Error: " + e.message; } };
    ["rx-p", "rx-f", "rx-t"].forEach((x) => document.getElementById(x).addEventListener("input", t)); t();
  } else if (id === "uuid") {
    body.innerHTML = `<button class="btn btn-primary" id="uu-g">Generate 5 UUIDs</button><div id="uu-o" class="tool-out-box"></div>`;
    const g = () => (document.getElementById("uu-o").textContent = Array.from({ length: 5 }, () => crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => ((Math.random() * 16) | 0).toString(16))).join("\n"));
    document.getElementById("uu-g").onclick = g; g();
  } else if (id === "jwt") {
    body.innerHTML = `<textarea id="jw-i" rows="3" placeholder="Paste JWT (aaa.bbb.ccc)"></textarea><div id="jw-o" class="tool-out-box"></div>`;
    document.getElementById("jw-i").addEventListener("input", (e) => {
      try { const p = e.target.value.split("."); document.getElementById("jw-o").textContent = `HEADER:\n${JSON.stringify(JSON.parse(atob(p[0])), null, 2)}\n\nPAYLOAD:\n${JSON.stringify(JSON.parse(atob(p[1])), null, 2)}`; }
      catch { document.getElementById("jw-o").textContent = "Paste a valid 3-part JWT."; }
    });
  } else if (id === "timestamp") {
    body.innerHTML = `<input type="number" id="ts-i" value="${Math.floor(Date.now() / 1000)}"/><div id="ts-o" class="tool-out-box"></div>`;
    const u = () => { const v = +document.getElementById("ts-i").value, d = new Date(v < 1e12 ? v * 1000 : v); document.getElementById("ts-o").textContent = `Local: ${d.toLocaleString()}\nISO: ${d.toISOString()}`; };
    document.getElementById("ts-i").addEventListener("input", u); u();
  } else if (id === "numbase") {
    body.innerHTML = `<input type="number" id="nb-i" value="255"/><div id="nb-o" class="tool-out-box"></div>`;
    const u = () => { const n = parseInt(document.getElementById("nb-i").value || "0", 10); document.getElementById("nb-o").textContent = `Dec: ${n}\nHex: 0x${n.toString(16).toUpperCase()}\nBin: ${n.toString(2)}\nOct: ${n.toString(8)}`; };
    document.getElementById("nb-i").addEventListener("input", u); u();
  } else if (id === "chmod") {
    body.innerHTML = `<input type="number" id="ch-i" value="755" min="0" max="777"/><div id="ch-o" class="tool-out-box"></div>`;
    const m = ["---","--x","-w-","-wx","r--","r-x","rw-","rwx"];
    const u = () => { const s = String(document.getElementById("ch-i").value).padStart(3, "0"); document.getElementById("ch-o").textContent = `Owner: ${m[+s[0]] || "?"} | Group: ${m[+s[1]] || "?"} | Public: ${m[+s[2]] || "?"}`; };
    document.getElementById("ch-i").addEventListener("input", u); u();
  } else if (id === "cron") {
    body.innerHTML = `<input id="cr-i" value="*/5 * * * *"/><div id="cr-o" class="tool-out-box"></div>`;
    const u = () => { const [mi, h, d, mo, w] = document.getElementById("cr-i").value.trim().split(/\s+/); document.getElementById("cr-o").textContent = `Minute: ${mi || "*"}\nHour: ${h || "*"}\nDay: ${d || "*"}\nMonth: ${mo || "*"}\nWeekday: ${w || "*"}`; };
    document.getElementById("cr-i").addEventListener("input", u); u();
  } else if (id === "httpstat") {
    const codes = { 200:"OK",201:"Created",301:"Moved Permanently",400:"Bad Request",401:"Unauthorized",403:"Forbidden",404:"Not Found",429:"Too Many Requests",500:"Server Error",502:"Bad Gateway" };
    body.innerHTML = `<input type="number" id="hs-i" value="404"/><div id="hs-o" class="tool-out-box"></div>`;
    const u = () => { const c = +document.getElementById("hs-i").value; document.getElementById("hs-o").textContent = `${c}: ${codes[c] || "Standard HTTP Status"}`; };
    document.getElementById("hs-i").addEventListener("input", u); u();
  } else if (id === "semver") {
    body.innerHTML = `<input id="sv-i" value="1.2.0"/><div id="sv-o" class="tool-out-box"></div>`;
    const u = () => { const [a, b, c] = document.getElementById("sv-i").value.split(".").map((n) => parseInt(n, 10) || 0); document.getElementById("sv-o").textContent = `Patch: ${a}.${b}.${c + 1}\nMinor: ${a}.${b + 1}.0\nMajor: ${a + 1}.0.0`; };
    document.getElementById("sv-i").addEventListener("input", u); u();
  } else if (id === "gitignore") {
    body.innerHTML = `<select id="gi-s"><option value="node">Node / Web</option><option value="python">Python</option><option value="vscode">VS Code / Mac</option></select><div id="gi-o" class="tool-out-box"></div>`;
    const map = { node:"node_modules/\n.env\ndist/\n.wrangler/", python:"__pycache__/\n*.pyc\nvenv/\n.env", vscode:".vscode/\n.DS_Store\nThumbs.db" };
    const u = () => (document.getElementById("gi-o").textContent = map[document.getElementById("gi-s").value]);
    document.getElementById("gi-s").onchange = u; u();
  } else if (id === "colors" || id === "palette") {
    body.innerHTML = `<input type="color" id="cl-p" value="#0a84ff"/><div id="cl-o" class="tool-out-box"></div>`;
    const u = () => {
      const h = document.getElementById("cl-p").value, r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16);
      if (id === "colors") document.getElementById("cl-o").textContent = `HEX: ${h}\nRGB: rgb(${r}, ${g}, ${b})`;
      else {
        const shades = [0.4, 0.7, 1, 1.25, 1.5].map((f) => "#" + [r, g, b].map((v) => Math.min(255, Math.round(v * f)).toString(16).padStart(2, "0")).join(""));
        document.getElementById("cl-o").innerHTML = shades.map((s) => `<span style="display:inline-block;padding:6px 10px;margin:3px;border-radius:8px;background:${escToolHtml(s)};color:#fff;text-shadow:0 1px 2px #000;">${escToolHtml(s)}</span>`).join("");
      }
    };
    document.getElementById("cl-p").addEventListener("input", u); u();
  } else if (id === "contrast") {
    body.innerHTML = `<div class="btn-row"><input type="color" id="ct-1" value="#ffffff"/><input type="color" id="ct-2" value="#0a84ff"/></div><div id="ct-o" class="tool-out-box"></div>`;
    const lum = (h) => { const a = [1, 3, 5].map((i) => { let v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
    const u = () => { const l1 = lum(document.getElementById("ct-1").value), l2 = lum(document.getElementById("ct-2").value), r = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); document.getElementById("ct-o").textContent = `Contrast Ratio: ${r.toFixed(2)}:1\nWCAG AA: ${r >= 4.5 ? "PASS" : "FAIL"}\nWCAG AAA: ${r >= 7 ? "PASS" : "FAIL"}`; };
    ["ct-1", "ct-2"].forEach((x) => document.getElementById(x).addEventListener("input", u)); u();
  } else if (id === "gradient" || id === "shadow" || id === "radius" || id === "glassgen") {
    body.innerHTML = `<div id="cs-prev" style="height:88px;border-radius:14px;background:#0a84ff;margin:6px 0;"></div><label class="small">Control<input type="range" id="cs-v" min="4" max="48" value="20"/></label><div id="cs-o" class="tool-out-box"></div>`;
    const u = () => {
      const v = +document.getElementById("cs-v").value, pr = document.getElementById("cs-prev"), o = document.getElementById("cs-o");
      if (id === "gradient") { const css = `linear-gradient(${v * 7}deg, #0a84ff, #ffd60a)`; pr.style.background = css; o.textContent = `background: ${css};`; }
      else if (id === "shadow") { const s = `0 ${v}px ${v * 2}px rgba(10,132,255,0.45)`; pr.style.boxShadow = s; o.textContent = `box-shadow: ${s};`; }
      else if (id === "radius") { pr.style.borderRadius = `${v}px`; o.textContent = `border-radius: ${v}px;`; }
      else { pr.style.background = "rgba(255,255,255,0.12)"; pr.style.backdropFilter = `blur(${v}px)`; o.textContent = `background: rgba(255,255,255,0.12);\nbackdrop-filter: blur(${v}px);`; }
    };
    document.getElementById("cs-v").addEventListener("input", u); u();
  } else if (id === "badge" || id === "svgcircle" || id === "favicon") {
    body.innerHTML = `<div class="btn-row"><input id="sg-t" value="${id === "favicon" ? "S" : id === "svgcircle" ? "SK" : "stickore"}"/><input type="color" id="sg-c" value="#0a84ff" style="max-width:70px;"/></div><div id="sg-p" style="text-align:center;padding:10px;"></div><button class="btn btn-primary" id="sg-dl">Download</button>`;
    let svg = "";
    const u = () => {
      const t = escToolHtml(document.getElementById("sg-t").value);
      const rawC = document.getElementById("sg-c").value;
      const c = /^#[0-9a-f]{6}$/i.test(rawC) ? rawC : "#0a84ff";
      if (id === "badge") svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="28"><rect width="160" height="28" rx="6" fill="${c}"/><text x="80" y="18" fill="#fff" font-family="sans-serif" font-size="12" font-weight="bold" text-anchor="middle">${t}</text></svg>`;
      else svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="16" fill="${c}"/><text x="32" y="42" fill="#fff" font-family="sans-serif" font-size="28" font-weight="bold" text-anchor="middle">${t}</text></svg>`;
      document.getElementById("sg-p").innerHTML = svg;
    };
    ["sg-t", "sg-c"].forEach((x) => document.getElementById(x).addEventListener("input", u)); u();
    document.getElementById("sg-dl").onclick = () => dlUrl("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg), `${id}.svg`);
  } else if (["aspect", "pxrem", "typeclamp", "units", "age", "percent", "bmi", "discount", "margin", "splitbill", "roman"].includes(id)) {
    body.innerHTML = `<div class="btn-row"><input id="ca-1" value="1920"/><input id="ca-2" value="1080"/></div><div id="ca-o" class="tool-out-box"></div>`;
    const i1 = document.getElementById("ca-1"), i2 = document.getElementById("ca-2"), o = document.getElementById("ca-o");
    if (id === "pxrem") { i1.value = 16; i2.value = 16; }
    if (id === "age") { i1.type = "date"; i1.value = "2012-01-01"; i2.hidden = true; }
    if (id === "bmi") { i1.value = 165; i2.value = 55; }
    if (id === "discount" || id === "percent") { i1.value = 500; i2.value = 20; }
    if (id === "margin") { i1.value = 100; i2.value = 30; }
    if (id === "splitbill") { i1.value = 600; i2.value = 4; }
    if (id === "roman") { i1.value = 2026; i2.hidden = true; }
    const u = () => {
      const a = +i1.value || 0, b = +i2.value || 1;
      if (id === "aspect") o.textContent = `Height for 16:9 from ${a}px = ${Math.round((a * 9) / 16)}px`;
      else if (id === "pxrem") o.textContent = `${a}px / ${b}px base = ${(a / b).toFixed(3)} rem`;
      else if (id === "typeclamp") o.textContent = `font-size: clamp(1rem, 2.5vw, ${(a / 100).toFixed(2)}rem);`;
      else if (id === "units") o.textContent = `${a} cm = ${(a / 2.54).toFixed(2)} in | ${a} kg = ${(a * 2.205).toFixed(2)} lbs`;
      else if (id === "age") { const d = Math.floor((Date.now() - new Date(i1.value).getTime()) / 86400000); o.textContent = `Age: ~${Math.floor(d / 365.25)} years (${d} days)`; }
      else if (id === "percent") o.textContent = `${b}% of ${a} = ${((a * b) / 100).toFixed(2)}`;
      else if (id === "bmi") { const m = a / 100, bmi = b / (m * m); o.textContent = `Height ${a}cm, ${b}kg -> BMI: ${bmi.toFixed(1)}`; }
      else if (id === "discount") o.textContent = `Original: ${a} | ${b}% off = -${((a * b) / 100).toFixed(2)} -> Final: ${(a * (1 - b / 100)).toFixed(2)}`;
      else if (id === "margin") o.textContent = `Sale: ${a} Crowns | ${b}% Tax: ${Math.round((a * b) / 100)} | Creator Earned: ${a - Math.round((a * b) / 100)} Crowns`;
      else if (id === "splitbill") o.textContent = `Total ${a} / ${b} people = ${(a / b).toFixed(2)} each`;
      else if (id === "roman") {
        let n = Math.min(3999, Math.max(1, Math.floor(a))), res = "";
        [[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]].forEach(([v, s]) => { while (n >= v) { res += s; n -= v; } });
        o.textContent = `Roman: ${res}`;
      }
    };
    i1.addEventListener("input", u); i2.addEventListener("input", u); u();
  } else if (id === "invoice") {
    body.innerHTML = `<input id="iv-to" value="Alex"/><div class="btn-row"><input id="iv-it" value="Design Pack"/><input type="number" id="iv-am" value="50"/></div><button id="iv-go" class="btn btn-primary">Print PDF Invoice</button>`;
    document.getElementById("iv-go").onclick = () => { const w = window.open("", "_blank"); w.document.write(`<html><body style="font-family:sans-serif;padding:40px;"><h1>stickore Invoice</h1><p>Seller: @${escToolHtml(state.user)}</p><p>Buyer: ${escToolHtml(document.getElementById("iv-to").value)}</p><p>${escToolHtml(document.getElementById("iv-it").value)}: <strong>${escToolHtml(document.getElementById("iv-am").value)} Crowns</strong></p><script>window.print()<\/script></body></html>`); };
  } else if (id === "password") {
    body.innerHTML = `<label class="small">Length (<span id="pw-lv">16</span>)<input type="range" id="pw-l" min="8" max="32" value="16"/></label><button class="btn btn-primary" id="pw-g">Generate</button><div id="pw-o" class="tool-out-box"></div>`;
    const g = () => { const l = +document.getElementById("pw-l").value, ch = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%"; document.getElementById("pw-lv").textContent = l; document.getElementById("pw-o").textContent = Array.from({ length: l }, () => ch[Math.floor(Math.random() * ch.length)]).join(""); };
    document.getElementById("pw-l").oninput = g; document.getElementById("pw-g").onclick = g; g();
  } else if (id === "pomodoro" || id === "stopwatch") {
    body.innerHTML = `<div id="tm-disp" style="font-size:2.4rem;font-weight:800;text-align:center;font-variant-numeric:tabular-nums;">${id === "pomodoro" ? "25:00" : "00:00"}</div><div class="btn-row"><button class="btn btn-primary" id="tm-st">Start</button><button class="btn btn-secondary" id="tm-rs">Reset</button></div>`;
    let sec = id === "pomodoro" ? 1500 : 0;
    const draw = () => { const m = String(Math.floor(sec / 60)).padStart(2, "0"), s = String(sec % 60).padStart(2, "0"); document.getElementById("tm-disp").textContent = `${m}:${s}`; };
    document.getElementById("tm-st").onclick = () => { clearInterval(activeTimerInterval); activeTimerInterval = setInterval(() => { sec = id === "pomodoro" ? Math.max(0, sec - 1) : sec + 1; draw(); }, 1000); };
    document.getElementById("tm-rs").onclick = () => { clearInterval(activeTimerInterval); sec = id === "pomodoro" ? 1500 : 0; draw(); };
  } else if (id === "dice") {
    body.innerHTML = `<div class="btn-row"><button class="btn btn-primary" id="dc-6">Roll D6</button><button class="btn btn-secondary" id="dc-20">Roll D20</button><button class="btn btn-secondary" id="dc-c">Flip Coin</button></div><div id="dc-o" class="tool-out-box" style="text-align:center;font-size:1.3rem;">Ready</div>`;
    document.getElementById("dc-6").onclick = () => (document.getElementById("dc-o").textContent = `D6: ${1 + Math.floor(Math.random() * 6)}`);
    document.getElementById("dc-20").onclick = () => (document.getElementById("dc-o").textContent = `D20: ${1 + Math.floor(Math.random() * 20)}`);
    document.getElementById("dc-c").onclick = () => (document.getElementById("dc-o").textContent = Math.random() < 0.5 ? "Heads" : "Tails");
  } else if (id === "typing") {
    const sample = "creative builders turn wild ideas into real tools inside stickore";
    body.innerHTML = `<div class="status-item">${sample}</div><input id="ty-i" placeholder="Start typing the line above..."/><div id="ty-o" class="tool-out-box">WPM: 0</div>`;
    let t0 = 0;
    document.getElementById("ty-i").addEventListener("input", (e) => {
      if (!t0) t0 = Date.now();
      const mins = Math.max(0.05, (Date.now() - t0) / 60000), words = e.target.value.trim().split(/\s+/).filter(Boolean).length;
      document.getElementById("ty-o").textContent = `Speed: ${Math.round(words / mins)} WPM${e.target.value === sample ? " • Complete" : ""}`;
    });
  }
}

window.renderToolsGrid = renderToolsGrid;
renderToolsGrid();
