const enc = new TextEncoder();

const PLAN_TIERS = {
  solo:  { id: "solo",  label: "Solo",          priceInr: 49,  crownPrice: 49,  maxSeats: 1,  dailyCredits: 100 },
  squad: { id: "squad", label: "Squad (5)",     priceInr: 149, crownPrice: 149, maxSeats: 5,  dailyCredits: 100 },
  club:  { id: "club",  label: "Club (10)",     priceInr: 249, crownPrice: 249, maxSeats: 10, dailyCredits: 100 },
  class: { id: "class", label: "Class / School (30)", priceInr: 499, crownPrice: 499, maxSeats: 30, dailyCredits: 100 },
};

const FREE_DAILY_CREDITS = 10;
const SWAP_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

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

function randomInviteCode(len = 8) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => chars[b % chars.length]).join("");
}

function todayKey() {
  // India-friendly daily reset (IST = UTC+5:30)
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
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

function userHasActiveMembership(me, circles, callerSub) {
  if (me?.membership && me.membership.active && (!me.membership.expiresAt || Date.now() < me.membership.expiresAt)) {
    return true;
  }
  return (Array.isArray(circles) ? circles : []).some((c) =>
    c.active !== false &&
    (!c.expiresAt || Date.now() < c.expiresAt) &&
    Array.isArray(c.members) &&
    c.members.some((m) => m.ownerSub === callerSub)
  );
}

function normalizeDailyCredits(me, hasMember) {
  const today = todayKey();
  const limit = hasMember ? 100 : FREE_DAILY_CREDITS;
  const cur = me?.dailyCredits && me.dailyCredits.date === today ? me.dailyCredits : { date: today, used: 0 };
  return { date: today, used: Math.max(0, Number(cur.used) || 0), limit, remaining: Math.max(0, limit - (Number(cur.used) || 0)) };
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

function sanitizeCircleForMember(circle, callerSub) {
  const isOwner = circle.ownerSub === callerSub;
  return {
    id: circle.id,
    name: circle.name,
    kind: circle.kind,
    tierId: circle.tierId,
    tierLabel: PLAN_TIERS[circle.tierId]?.label || circle.tierId,
    inviteCode: isOwner ? circle.inviteCode : "",
    maxSeats: circle.maxSeats,
    isOwner,
    ownerName: circle.ownerName,
    createdAt: circle.createdAt,
    expiresAt: circle.expiresAt || null,
    members: (circle.members || []).map((m) => ({
      username: m.username,
      role: m.role || "member",
      joinedAt: m.joinedAt,
      isSelf: m.ownerSub === callerSub,
    })),
    messages: (circle.messages || []).slice(-60),
    sharedProjects: (circle.sharedProjects || []).slice(0, 30),
  };
}

function sanitizePlatformForCaller(plat, callerHash, callerSub, ownerAuth) {
  if (!plat) return null;
  const safeAds = (Array.isArray(plat.ads) ? plat.ads : []).map((ad) => {
    const seenList = Array.isArray(ad.seenByUsers) ? ad.seenByUsers : [];
    const { seenByUsers, ...rest } = ad;
    return { ...rest, alreadySeenByMe: seenList.includes(callerHash) };
  });

  const rawLikes = plat.articleLikes && typeof plat.articleLikes === "object" ? plat.articleLikes : {};
  const articleLikeState = {};
  for (const [artId, list] of Object.entries(rawLikes)) {
    const arr = Array.isArray(list) ? list : [];
    articleLikeState[artId] = { count: arr.length, likedByMe: arr.includes(callerHash) };
  }

  const allCircles = Array.isArray(plat.circles) ? plat.circles : [];
  const myCircles = allCircles
    .filter((c) => Array.isArray(c.members) && c.members.some((m) => m.ownerSub === callerSub))
    .map((c) => sanitizeCircleForMember(c, callerSub));

  const base = {
    economyStage: 1, // Real-money stays locked until server ledger + guardian KYC are complete
    taxPercent: typeof plat.taxPercent === "number" ? plat.taxPercent : 30,
    markedItemIds: Array.isArray(plat.markedItemIds) ? plat.markedItemIds : [],
    officialCatalog: Array.isArray(plat.officialCatalog) ? plat.officialCatalog : [],
    marketItems: Array.isArray(plat.marketItems) ? plat.marketItems : [],
    packs: Array.isArray(plat.packs) ? plat.packs : [],
    customAIs: Array.isArray(plat.customAIs) ? plat.customAIs : [],
    ads: safeAds,
    articleLikeState,
    myCircles,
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
      circleCount: allCircles.length,
    };
  }

  const myPayouts = (Array.isArray(plat.payoutRequests) ? plat.payoutRequests : [])
    .filter((r) => r.ownerSub === callerSub)
    .map(({ email, ...rest }) => rest);

  return { ...base, myPayouts };
}

function emptyPlatformState() {
  return {
    economyStage: 1, taxPercent: 30, officialCatalog: [], marketItems: [], packs: [], customAIs: [],
    ads: [], articleLikes: {}, circles: [], markedItemIds: [], payoutRequests: [], auditLog: [],
    transactions: [], adRevenueCrowns: 0, acc1Balance: 0, acc2Balance: 0,
  };
}

export async function onRequestGet({ request, env }) {
  const session = await requireSession(request, env);
  if (!session) return Response.json({ ok: false, error: "Valid session required." }, { status: 401 });
  if (!env.STICKORE_KV) return Response.json({ ok: true, mode: "local-browser-fallback", data: null });

  const plat = (await env.STICKORE_KV.get("platform_state", "json")) || emptyPlatformState();
  const users = (await env.STICKORE_KV.get("users_state", "json")) || {};
  const [myUsername, me] = findUserEntry(users, session);
  const callerHash = "h_" + (await sha256Hex(session.sub)).slice(0, 16);
  const ownerAuth = await verifyOwnerHeader(request, session, env);
  const isOwner = await isOwnerAccount(session, env);
  const hasMember = userHasActiveMembership(me, plat.circles, session.sub);
  const dailyCredits = normalizeDailyCredits(me, hasMember);

  return Response.json({
    ok: true,
    mode: "cloudflare-kv",
    isOwner,
    myUsername,
    hasActiveMembership: hasMember,
    dailyCredits,
    me: me ? { ...me, dailyCredits } : null,
    publicProfiles: buildPublicProfiles(users),
    platform: sanitizePlatformForCaller(plat, callerHash, session.sub, ownerAuth),
  });
}

export async function onRequestPost({ request, env }) {
  const session = await requireSession(request, env);
  if (!session) return Response.json({ ok: false, error: "Valid session required." }, { status: 401 });
  if (!env.STICKORE_KV) return Response.json({ ok: false, error: "Bind STICKORE_KV namespace in Cloudflare Pages Settings." }, { status: 501 });

  let body;
  try { body = await request.json(); } catch { return Response.json({ ok: false, error: "Invalid JSON" }, { status: 400 }); }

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
      dailyCredits: existing.dailyCredits || { date: todayKey(), used: 0 },
      membership: existing.membership || null,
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
    if (p.membership && typeof p.membership === "object" && p.membership.mode === "sandbox") {
      updated.membership = {
        active: Boolean(p.membership.active),
        tierId: PLAN_TIERS[p.membership.tierId] ? p.membership.tierId : "solo",
        mode: "sandbox",
        expiresAt: Number(p.membership.expiresAt) || (Date.now() + 30 * 24 * 60 * 60 * 1000),
      };
    }

    users[uname] = updated;
    await env.STICKORE_KV.put("users_state", JSON.stringify(users));
    return Response.json({ ok: true, username: uname, me: updated });
  }

  if (scope === "community") {
    const users = (await env.STICKORE_KV.get("users_state", "json")) || {};
    const [uname, meRec] = findUserEntry(users, session);
    const callerName = uname || "creator";
    const callerHash = "h_" + (await sha256Hex(session.sub)).slice(0, 16);
    const plat = (await env.STICKORE_KV.get("platform_state", "json")) || emptyPlatformState();
    if (!plat.articleLikes || typeof plat.articleLikes !== "object") plat.articleLikes = {};
    if (!Array.isArray(plat.circles)) plat.circles = [];

    const action = String(body?.action || "");
    const payload = body?.payload || {};

    if (action === "toggleArticleLike") {
      const artId = String(payload.articleId || "").trim().slice(0, 80);
      if (!artId) return Response.json({ ok: false, error: "Missing articleId." }, { status: 400 });
      const list = Array.isArray(plat.articleLikes[artId]) ? plat.articleLikes[artId] : [];
      const idx = list.indexOf(callerHash);
      let likedByMe = false;
      if (idx >= 0) {
        list.splice(idx, 1);
        likedByMe = false;
      } else {
        list.push(callerHash);
        likedByMe = true;
      }
      plat.articleLikes[artId] = list;
      await env.STICKORE_KV.put("platform_state", JSON.stringify(plat));
      return Response.json({ ok: true, articleId: artId, count: list.length, likedByMe });
    }

    if (action === "consumeCredits") {
      if (!uname || !meRec) return Response.json({ ok: false, error: "Profile not found." }, { status: 404 });
      const amt = Math.max(1, Math.min(20, parseInt(payload.amount, 10) || 1));
      const hasMember = userHasActiveMembership(meRec, plat.circles, session.sub);
      const cur = normalizeDailyCredits(meRec, hasMember);
      if (cur.remaining < amt) {
        return Response.json({ ok: false, error: `Out of daily credits (${cur.remaining}/${cur.limit} left). Resets at midnight IST or upgrade to a Seller Pass.`, dailyCredits: cur }, { status: 429 });
      }
      meRec.dailyCredits = { date: cur.date, used: cur.used + amt };
      users[uname] = meRec;
      await env.STICKORE_KV.put("users_state", JSON.stringify(users));
      return Response.json({ ok: true, dailyCredits: normalizeDailyCredits(meRec, hasMember) });
    }

    if (action === "createCircle") {
      const name = String(payload.name || "").trim().slice(0, 60);
      const kind = ["friends", "family", "school"].includes(payload.kind) ? payload.kind : "friends";
      const tier = PLAN_TIERS[payload.tierId] || PLAN_TIERS.squad;
      if (!name) return Response.json({ ok: false, error: "Circle name required." }, { status: 400 });
      const circle = {
        id: `cir_${Date.now()}_${randomInviteCode(4)}`,
        name, kind, tierId: tier.id, maxSeats: tier.maxSeats,
        inviteCode: randomInviteCode(8),
        ownerSub: session.sub, ownerName: callerName,
        active: true, mode: "sandbox",
        createdAt: new Date().toLocaleDateString(),
        expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
        members: [{ ownerSub: session.sub, username: callerName, role: "owner", joinedAt: new Date().toLocaleDateString() }],
        blockedSubs: [],
        lastSwapAt: {},
        messages: [],
        sharedProjects: [],
      };
      plat.circles.unshift(circle);
      await env.STICKORE_KV.put("platform_state", JSON.stringify(plat));
      return Response.json({ ok: true, circle: sanitizeCircleForMember(circle, session.sub) });
    }

    if (action === "joinCircle") {
      const code = String(payload.inviteCode || "").trim().toUpperCase();
      const circle = plat.circles.find((c) => c.inviteCode === code && c.active !== false);
      if (!circle) return Response.json({ ok: false, error: "Invalid invite code." }, { status: 404 });
      if ((circle.blockedSubs || []).includes(session.sub)) {
        return Response.json({ ok: false, error: "You cannot join this circle." }, { status: 403 });
      }
      if ((circle.members || []).some((m) => m.ownerSub === session.sub)) {
        return Response.json({ ok: true, circle: sanitizeCircleForMember(circle, session.sub) });
      }
      if ((circle.members || []).length >= circle.maxSeats) {
        return Response.json({ ok: false, error: `Circle is full (${circle.maxSeats}/${circle.maxSeats} seats used).` }, { status: 409 });
      }
      circle.members.push({ ownerSub: session.sub, username: callerName, role: "member", joinedAt: new Date().toLocaleDateString() });
      await env.STICKORE_KV.put("platform_state", JSON.stringify(plat));
      return Response.json({ ok: true, circle: sanitizeCircleForMember(circle, session.sub) });
    }

    if (action === "leaveCircle") {
      const circle = plat.circles.find((c) => c.id === payload.circleId);
      if (!circle) return Response.json({ ok: false, error: "Circle not found." }, { status: 404 });
      if (circle.ownerSub === session.sub) {
        return Response.json({ ok: false, error: "Owners cannot leave their own circle." }, { status: 400 });
      }
      circle.members = (circle.members || []).filter((m) => m.ownerSub !== session.sub);
      if (!circle.lastSwapAt) circle.lastSwapAt = {};
      circle.lastSwapAt[callerHash] = Date.now();
      await env.STICKORE_KV.put("platform_state", JSON.stringify(plat));
      return Response.json({ ok: true });
    }

    if (action === "kickCircleMember") {
      const circle = plat.circles.find((c) => c.id === payload.circleId);
      if (!circle || circle.ownerSub !== session.sub) {
        return Response.json({ ok: false, error: "Only the Circle owner can remove members." }, { status: 403 });
      }
      const targetName = String(payload.username || "");
      const target = (circle.members || []).find((m) => m.username === targetName && m.ownerSub !== session.sub);
      if (!target) return Response.json({ ok: false, error: "Member not found." }, { status: 404 });
      const last = circle.lastSwapAt?.owner || 0;
      if (payload.block && Date.now() - last < 0) { /* block bypasses swap cooldown */ }
      circle.members = circle.members.filter((m) => m.ownerSub !== target.ownerSub);
      if (payload.block) {
        if (!Array.isArray(circle.blockedSubs)) circle.blockedSubs = [];
        if (!circle.blockedSubs.includes(target.ownerSub)) circle.blockedSubs.push(target.ownerSub);
      } else {
        if (!circle.lastSwapAt) circle.lastSwapAt = {};
        if (last && Date.now() - last < SWAP_COOLDOWN_MS) {
          return Response.json({ ok: false, error: "Seat swap cooldown active (1 swap per 7 days unless blocking)." }, { status: 429 });
        }
        circle.lastSwapAt.owner = Date.now();
      }
      await env.STICKORE_KV.put("platform_state", JSON.stringify(plat));
      return Response.json({ ok: true, circle: sanitizeCircleForMember(circle, session.sub) });
    }

    if (action === "postCircleMessage") {
      const circle = plat.circles.find((c) => c.id === payload.circleId);
      if (!circle || !(circle.members || []).some((m) => m.ownerSub === session.sub)) {
        return Response.json({ ok: false, error: "Join this circle first." }, { status: 403 });
      }
      const text = String(payload.text || "").trim().slice(0, 600);
      if (!text) return Response.json({ ok: false, error: "Empty message." }, { status: 400 });
      if (!Array.isArray(circle.messages)) circle.messages = [];
      circle.messages.push({ id: `cm_${Date.now()}`, author: callerName, text, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
      circle.messages = circle.messages.slice(-80);
      await env.STICKORE_KV.put("platform_state", JSON.stringify(plat));
      return Response.json({ ok: true, circle: sanitizeCircleForMember(circle, session.sub) });
    }

    if (action === "shareCircleProject") {
      const circle = plat.circles.find((c) => c.id === payload.circleId);
      if (!circle || !(circle.members || []).some((m) => m.ownerSub === session.sub)) {
        return Response.json({ ok: false, error: "Join this circle first." }, { status: 403 });
      }
      const title = String(payload.title || "Untitled").trim().slice(0, 60);
      const htmlCode = String(payload.htmlCode || "").slice(0, 45000);
      const note = String(payload.note || "").trim().slice(0, 200);
      if (!Array.isArray(circle.sharedProjects)) circle.sharedProjects = [];
      circle.sharedProjects.unshift({ id: `cp_${Date.now()}`, title, author: callerName, note, htmlCode, updatedAt: new Date().toLocaleDateString() });
      circle.sharedProjects = circle.sharedProjects.slice(0, 30);
      await env.STICKORE_KV.put("platform_state", JSON.stringify(plat));
      return Response.json({ ok: true, circle: sanitizeCircleForMember(circle, session.sub) });
    }

    if (action === "reportCircleItem") {
      plat.auditLog.unshift(`[${new Date().toLocaleTimeString()}] Safety report in circle ${String(payload.circleId || "").slice(0, 24)} by @${callerName}: ${String(payload.reason || "reported").slice(0, 120)}`);
      plat.auditLog = plat.auditLog.slice(0, 35);
      await env.STICKORE_KV.put("platform_state", JSON.stringify(plat));
      return Response.json({ ok: true });
    }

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
        ctaLabel: String(payload.ctaLabel || "Explore").slice(0, 40),
        ctaLink: sanitizeHttpUrl(payload.ctaLink),
        imgSrc: sanitizeImgUrl(payload.imgSrc),
        creator: callerName,
        targetPersonas: Array.isArray(payload.targetPersonas) ? payload.targetPersonas.slice(0, 12) : [],
        targetGuilds: Array.isArray(payload.targetGuilds) ? payload.targetGuilds.slice(0, 10) : [],
        targetExp: String(payload.targetExp || "any"),
        pricePaid, maxImpressions: maxImp, impressions: 0, clicks: 0, seenByUsers: [],
        status: "active", createdAt: new Date().toLocaleDateString(),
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
    if (!ownerAuth) return Response.json({ ok: false, error: "Owner authentication required." }, { status: 403 });
    const existing = (await env.STICKORE_KV.get("platform_state", "json")) || emptyPlatformState();
    const next = {
      ...existing,
      economyStage: 1,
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
