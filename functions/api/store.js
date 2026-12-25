  const enc = new TextEncoder();

  function toB64Url(bytes) {
    let bin = "";
    const arr = new Uint8Array(bytes);
    for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function fromB64UrlStr(str) {
    const b64 = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
    return atob(b64);
  }

  async function hmac(text, secret) {
    const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    return toB64Url(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
  }

  async function safeEq(a, b) {
    const ha = await crypto.subtle.digest("SHA-256", enc.encode(String(a)));
    const hb = await crypto.subtle.digest("SHA-256", enc.encode(String(b)));
    return crypto.subtle.timingSafeEqual(ha, hb);
  }

  async function sha256Hex(text) {
    const buf = await crypto.subtle.digest("SHA-256", enc.encode(String(text)));
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
  }

  async function verifySignedToken(token, secret) {
    const [payload, sig] = String(token || "").split(".");
    if (!payload || !sig || !secret) return null;
    const expected = await hmac(payload, secret);
    if (!(await safeEq(sig, expected))) return null;
    try {
      const data = JSON.parse(fromB64UrlStr(payload));
      if (typeof data.exp !== "number" || Date.now() >= data.exp) return null;
      return data;
    } catch {
      return null;
    }
  }

  async function requireSession(request, env) {
    if (!env.APP_SECRET) return null;
    const authHeader = request.headers.get("Authorization") || "";
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const session = await verifySignedToken(bearer, env.APP_SECRET);
    if (!session || !session.verified || !session.sub) return null;
    return session;
  }

  async function isOwnerAccount(session, env) {
    const sessionEmail = String(session?.email || "").trim().toLowerCase();
    if (!sessionEmail) return false;
    const ownerEmail = String(env.OWNER_EMAIL || "").trim().toLowerCase();
    if (ownerEmail && (await safeEq(sessionEmail, ownerEmail))) return true;
    const coOwners = String(env.COOWNER_EMAILS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    for (const c of coOwners) {
      if (await safeEq(sessionEmail, c)) return true;
    }
    return false;
  }

  async function verifyOwnerHeader(request, session, env) {
    if (!(await isOwnerAccount(session, env))) return null;
    const tok = request.headers.get("X-Owner-Token") || "";
    const parsed = await verifySignedToken(tok, env.APP_SECRET);
    if (!parsed || !parsed.email || !(await safeEq(parsed.email, session.email))) return null;
    return parsed;
  }

  function sanitizeHttpUrl(u) {
    const s = String(u || "").trim();
    if (!s) return "";
    if (s.startsWith("#")) return /^#[a-z0-9_-]{1,40}$/i.test(s) ? s : "";
    try {
      const parsed = new URL(s);
      return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : "";
    } catch {
      return "";
    }
  }

  function sanitizeImgUrl(u) {
    const s = String(u || "").trim();
    if (!s) return "";
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(s)) return s;
    try {
      const parsed = new URL(s);
      return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : "";
    } catch {
      return "";
    }
  }

  function findUserEntry(users, session) {
    const sub = String(session.sub);
    for (const [uname, rec] of Object.entries(users)) {
      if (rec && rec.ownerSub === sub) return [uname, rec];
    }
    const contact = String(session.email || session.phone || "").toLowerCase();
    if (contact) {
      for (const [uname, rec] of Object.entries(users)) {
        if (rec && String(rec.contact || "").toLowerCase() === contact) return [uname, rec];
      }
    }
    return [null, null];
  }

  function buildPublicProfiles(users) {
    const pub = {};
    for (const [uname, u] of Object.entries(users || {})) {
      if (!u) continue;
      pub[uname] = {
        personaRoles: Array.isArray(u.personaRoles) ? u.personaRoles : [],
        guildTags: Array.isArray(u.guildTags) ? u.guildTags : [],
        expLevel: String(u.expLevel || "beginner"),
        bio: String(u.bio || "").slice(0, 140),
        isCreatorPro: Boolean(u.isCreatorPro),
        verified: Boolean(u.verified),
      };
    }
    return pub;
  }

  function sanitizePlatformForCaller(plat, callerHash, callerSub, ownerAuth) {
    if (!plat) return null;
    const safeAds = (Array.isArray(plat.ads) ? plat.ads : []).map((ad) => {
      const seenList = Array.isArray(ad.seenByUsers) ? ad.seenByUsers : [];
      const { seenByUsers, ...rest } = ad;
      return {
        ...rest,
        alreadySeenByMe: seenList.includes(callerHash),
      };
    });

    const base = {
      economyStage: 1, // Real-money features stay locked until server-side ledger & payments are built
      taxPercent: typeof plat.taxPercent === "number" ? plat.taxPercent : 30,
      markedItemIds: Array.isArray(plat.markedItemIds) ? plat.markedItemIds : [],
      officialCatalog: Array.isArray(plat.officialCatalog) ? plat.officialCatalog : [],
      marketItems: Array.isArray(plat.marketItems) ? plat.marketItems : [],
      packs: Array.isArray(plat.packs) ? plat.packs : [],
      customAIs: Array.isArray(plat.customAIs) ? plat.customAIs : [],
      ads: safeAds,
      transactions: Array.isArray(plat.transactions) ? plat.transactions.slice(0, 35) : [],
    };

    if (ownerAuth) {
      return {
        ...base,
        acc1Label: plat.acc1Label || "tax-vault",
        acc2Label: plat.acc2Label || "business-payout",
        acc1Balance: plat.acc1Balance || 0,
        acc2Balance: plat.acc2Balance || 0,
        adRevenueCrowns: plat.adRevenueCrowns || 0,
        totalTaxCollected: plat.totalTaxCollected || 0,
        totalOfficialRevenue: plat.totalOfficialRevenue || 0,
        payoutRequests: Array.isArray(plat.payoutRequests) ? plat.payoutRequests : [],
        auditLog: Array.isArray(plat.auditLog) ? plat.auditLog : [],
      };
    }

    const myPayouts = (Array.isArray(plat.payoutRequests) ? plat.payoutRequests : [])
      .filter((r) => r.ownerSub === callerSub)
      .map(({ email, ...rest }) => rest);

    return {
      ...base,
      myPayouts,
    };
  }

  export async function onRequestGet({ request, env }) {
    const session = await requireSession(request, env);
    if (!session) {
      return Response.json({ ok: false, error: "Valid session required." }, { status: 401 });
    }
    if (!env.STICKORE_KV) {
      return Response.json({ ok: true, mode: "local-browser-fallback", data: null });
    }

    const plat = (await env.STICKORE_KV.get("platform_state", "json")) || null;
    const users = (await env.STICKORE_KV.get("users_state", "json")) || {};
    const [myUsername, me] = findUserEntry(users, session);
    const callerHash = "h_" + (await sha256Hex(session.sub)).slice(0, 16);
    const ownerAuth = await verifyOwnerHeader(request, session, env);
    const isOwner = await isOwnerAccount(session, env);

    return Response.json({
      ok: true,
      mode: "cloudflare-kv",
      isOwner,
      myUsername,
      me: me || null,
      publicProfiles: buildPublicProfiles(users),
      platform: sanitizePlatformForCaller(plat, callerHash, session.sub, ownerAuth),
    });
  }

  export async function onRequestPost({ request, env }) {
    const session = await requireSession(request, env);
    if (!session) {
      return Response.json({ ok: false, error: "Valid session required." }, { status: 401 });
    }
    if (!env.STICKORE_KV) {
      return Response.json({ ok: false, error: "Bind STICKORE_KV namespace in Cloudflare Pages Settings." }, { status: 501 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return Response.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
    }

    const url = new URL(request.url);
    const scope = url.searchParams.get("scope") || "me";

    if (scope === "me") {
      const users = (await env.STICKORE_KV.get("users_state", "json")) || {};
      let [uname, existing] = findUserEntry(users, session);

      if (!uname) {
        const requested = String(body?.username || "").toLowerCase().replace(/[^a-z0-9_]/g, "");
        const fallback = session.email
          ? session.email.split("@")[0].replace(/[^a-z0-9_]/g, "")
          : `u_${String(session.phone || "").replace(/\D/g, "").slice(-6)}`;
        let candidate = requested || fallback || "creator";
        if (users[candidate] && users[candidate].ownerSub && users[candidate].ownerSub !== session.sub) {
          candidate = `${candidate}_${(await sha256Hex(session.sub)).slice(0, 4)}`;
        }
        uname = candidate;
        existing = {};
      }

      const p = body?.profile || {};
      const updated = {
        ...existing,
        ownerSub: session.sub,
        provider: session.channel,
        contact: session.email || session.phone || "",
        email: session.email || "",
        phone: session.phone || "",
        verified: true,
        hand: p.hand !== undefined ? p.hand : (existing.hand || null),
        personaRoles: Array.isArray(p.personaRoles) ? p.personaRoles.slice(0, 12) : (existing.personaRoles || []),
        guildTags: Array.isArray(p.guildTags) ? p.guildTags.slice(0, 10) : (existing.guildTags || []),
        expLevel: ["beginner", "intermediate", "pro"].includes(p.expLevel) ? p.expLevel : (existing.expLevel || "beginner"),
        bio: typeof p.bio === "string" ? p.bio.slice(0, 140) : (existing.bio || ""),
        profileCompleted: Boolean(p.profileCompleted ?? existing.profileCompleted),
        ownedItems: Array.isArray(p.ownedItems) ? p.ownedItems : (existing.ownedItems || ["duck", "star"]),
        ownedImages: Array.isArray(p.ownedImages) ? p.ownedImages : (existing.ownedImages || []),
        seenAdIds: Array.isArray(p.seenAdIds)
          ? Array.from(new Set([...(existing.seenAdIds || []), ...p.seenAdIds]))
          : (existing.seenAdIds || []),
        stickers: typeof existing.stickers === "number" ? existing.stickers : (typeof p.stickers === "number" ? p.stickers : 1000),
        earnedStickers: typeof existing.earnedStickers === "number" ? existing.earnedStickers : 0,
        pendingPayoutCrowns: typeof existing.pendingPayoutCrowns === "number" ? existing.pendingPayoutCrowns : 0,
        salesCount: typeof existing.salesCount === "number" ? existing.salesCount : 0,
        taxPaidTotal: typeof existing.taxPaidTotal === "number" ? existing.taxPaidTotal : 0,
        isCreatorPro: Boolean(existing.isCreatorPro),
        catEarnings: existing.catEarnings || { bots: 0, press: 0, designs: 0, others: 0 },
      };

      if (typeof p.stickers === "number" && p.stickers >= 0 && p.stickers <= 1000000) updated.stickers = p.stickers;
      if (typeof p.earnedStickers === "number" && p.earnedStickers >= 0 && p.earnedStickers <= 1000000) updated.earnedStickers = p.earnedStickers;
      if (typeof p.isCreatorPro === "boolean") updated.isCreatorPro = p.isCreatorPro;

      users[uname] = updated;
      await env.STICKORE_KV.put("users_state", JSON.stringify(users));
      return Response.json({ ok: true, username: uname, me: updated });
    }

    if (scope === "community") {
      const users = (await env.STICKORE_KV.get("users_state", "json")) || {};
      const [uname] = findUserEntry(users, session);
      const callerName = uname || "creator";
      const callerHash = "h_" + (await sha256Hex(session.sub)).slice(0, 16);
      const plat = (await env.STICKORE_KV.get("platform_state", "json")) || {
        economyStage: 1, taxPercent: 30, officialCatalog: [], marketItems: [], packs: [], customAIs: [],
        ads: [], markedItemIds: [], payoutRequests: [], auditLog: [], transactions: [], adRevenueCrowns: 0,
      };

      const action = String(body?.action || "");
      const payload = body?.payload || {};

      if (action === "publishDesign") {
        const imgSrc = sanitizeImgUrl(payload.imgSrc);
        if (!imgSrc) return Response.json({ ok: false, error: "Invalid image URL." }, { status: 400 });
        plat.marketItems.unshift({
          id: String(payload.id || `mkt_${Date.now()}`),
          title: String(payload.title || "Untitled").slice(0, 80),
          category: String(payload.category || "Design").slice(0, 30),
          guild: String(payload.guild || "art").slice(0, 20),
          seller: callerName,
          price: Math.max(0, parseInt(payload.price, 10) || 0),
          maxCopies: Math.max(0, parseInt(payload.maxCopies, 10) || 0),
          remaining: Math.max(0, parseInt(payload.remaining, 10) || 0),
          hash: String(payload.hash || ""),
          imgSrc,
        });
      } else if (action === "publishPack") {
        plat.packs.unshift({
          id: String(payload.id || `pack_${Date.now()}`),
          title: String(payload.title || "Pack").slice(0, 80),
          seller: callerName,
          price: Math.max(5, parseInt(payload.price, 10) || 45),
          itemIds: Array.isArray(payload.itemIds) ? payload.itemIds.slice(0, 5) : [],
        });
      } else if (action === "publishAI") {
        plat.customAIs.unshift({
          id: String(payload.id || `ai_${Date.now()}`),
          name: String(payload.name || "Custom AI").slice(0, 60),
          seller: callerName,
          style: String(payload.style || "cyber-neon").slice(0, 30),
          price: Math.max(10, parseInt(payload.price, 10) || 30),
          desc: String(payload.desc || "").slice(0, 120),
        });
      } else if (action === "launchAd") {
        const pricePaid = Math.max(25, parseInt(payload.pricePaid, 10) || 75);
        const maxImp = Math.max(1, parseInt(payload.maxImpressions, 10) || 100);
        plat.ads.unshift({
          id: String(payload.id || `ad_${Date.now()}`),
          title: String(payload.title || "").slice(0, 90),
          body: String(payload.body || "").slice(0, 400),
          ctaLabel: String(payload.ctaLabel || "Explore →").slice(0, 40),
          ctaLink: sanitizeHttpUrl(payload.ctaLink),
          imgSrc: sanitizeImgUrl(payload.imgSrc),
          creator: callerName,
          targetPersonas: Array.isArray(payload.targetPersonas) ? payload.targetPersonas.slice(0, 12) : [],
          targetGuilds: Array.isArray(payload.targetGuilds) ? payload.targetGuilds.slice(0, 10) : [],
          targetExp: String(payload.targetExp || "any"),
          pricePaid,
          maxImpressions: maxImp,
          impressions: 0,
          clicks: 0,
          seenByUsers: [],
          status: "active",
          createdAt: new Date().toLocaleDateString(),
        });
        plat.adRevenueCrowns = (plat.adRevenueCrowns || 0) + pricePaid;
        plat.acc2Balance = (plat.acc2Balance || 0) + pricePaid;
      } else if (action === "recordAdView") {
        const ad = plat.ads.find((x) => x.id === payload.adId);
        if (ad && ad.status === "active" && ad.impressions < ad.maxImpressions) {
          if (!Array.isArray(ad.seenByUsers)) ad.seenByUsers = [];
          if (!ad.seenByUsers.includes(callerHash)) {
            ad.seenByUsers.push(callerHash);
            ad.impressions += 1;
            if (ad.impressions >= ad.maxImpressions) ad.status = "completed";
          }
        }
      } else if (action === "recordAdClick") {
        const ad = plat.ads.find((x) => x.id === payload.adId);
        if (ad) ad.clicks = (ad.clicks || 0) + 1;
      } else if (action === "decrementStock") {
        const arr = payload.isOfficial ? plat.officialCatalog : plat.marketItems;
        const item = Array.isArray(arr) ? arr.find((x) => x.id === payload.itemId) : null;
        if (item && item.maxCopies > 0 && item.remaining > 0) item.remaining -= 1;
      } else if (action === "addTransaction") {
        const msg = String(payload.text || "").slice(0, 180);
        if (msg) plat.transactions.unshift(msg);
        plat.transactions = plat.transactions.slice(0, 35);
      } else {
        return Response.json({ ok: false, error: "Unsupported community action." }, { status: 400 });
      }

      await env.STICKORE_KV.put("platform_state", JSON.stringify(plat));
      return Response.json({ ok: true });
    }

    if (scope === "owner") {
      const ownerAuth = await verifyOwnerHeader(request, session, env);
      if (!ownerAuth) {
        return Response.json({ ok: false, error: "Owner authentication required to change platform settings." }, { status: 403 });
      }
      const existing = (await env.STICKORE_KV.get("platform_state", "json")) || {};
      const next = {
        ...existing,
        economyStage: 1, // Keep real-money features locked until server-side ledger & payments are built
        taxPercent: typeof body?.taxPercent === "number" ? Math.max(0, Math.min(90, body.taxPercent)) : (existing.taxPercent ?? 30),
        acc1Label: typeof body?.acc1Label === "string" ? body.acc1Label.slice(0, 80) : existing.acc1Label,
        acc2Label: typeof body?.acc2Label === "string" ? body.acc2Label.slice(0, 80) : existing.acc2Label,
        markedItemIds: Array.isArray(body?.markedItemIds) ? body.markedItemIds : (existing.markedItemIds || []),
        officialCatalog: Array.isArray(body?.officialCatalog) ? body.officialCatalog : (existing.officialCatalog || []),
        ads: Array.isArray(body?.ads) ? body.ads : (existing.ads || []),
        auditLog: Array.isArray(body?.auditLog) ? body.auditLog.slice(0, 35) : (existing.auditLog || []),
        transactions: Array.isArray(body?.transactions) ? body.transactions.slice(0, 35) : (existing.transactions || []),
      };
      await env.STICKORE_KV.put("platform_state", JSON.stringify(next));
      return Response.json({ ok: true });
    }

    return Response.json({ ok: false, error: "Invalid store scope." }, { status: 400 });
  }
