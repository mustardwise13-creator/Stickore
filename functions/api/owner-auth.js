const enc = new TextEncoder();
const memOwnerFails = new Map();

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

async function verifySessionToken(token, secret) {
  const [payload, sig] = String(token || "").split(".");
  if (!payload || !sig) return null;
  const expected = await hmac(payload, secret);
  if (!(await safeEq(sig, expected))) return null;
  try {
    const data = JSON.parse(fromB64UrlStr(payload));
    if (!data?.verified || typeof data.exp !== "number" || Date.now() >= data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

async function getFailRecord(env, key) {
  const now = Date.now();
  if (env.STICKORE_KV) {
    const v = await env.STICKORE_KV.get(key, "json");
    return v && v.resetAt > now ? v : null;
  }
  const v = memOwnerFails.get(key);
  return v && v.resetAt > now ? v : null;
}

async function setFailRecord(env, key, val, ttlSeconds) {
  if (env.STICKORE_KV) {
    await env.STICKORE_KV.put(key, JSON.stringify(val), { expirationTtl: Math.max(60, ttlSeconds) });
  } else {
    memOwnerFails.set(key, val);
  }
}

async function clearFailRecord(env, key) {
  if (env.STICKORE_KV) await env.STICKORE_KV.delete(key);
  else memOwnerFails.delete(key);
}

export async function onRequestPost({ request, env }) {
  const ownerEmail = String(env.OWNER_EMAIL || "").trim().toLowerCase();
  const ownerPass = String(env.OWNER_PASS || "");
  const coOwnerPass = String(env.COOWNER_PASS || env.OWNER_PASS || "");
  if (!env.APP_SECRET || !ownerEmail || !ownerPass) {
    return Response.json({ ok: false, error: "Owner env vars missing in Cloudflare." }, { status: 500 });
  }

  const authHeader = request.headers.get("Authorization") || "";
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const session = await verifySessionToken(bearer, env.APP_SECRET);
  if (!session || !session.email) {
    return Response.json({ ok: false, error: "Valid verified email session required first." }, { status: 401 });
  }

  const sessionEmail = String(session.email).trim().toLowerCase();
  const coOwners = String(env.COOWNER_EMAILS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

  const isMain = await safeEq(sessionEmail, ownerEmail);
  let isCo = false;
  for (const c of coOwners) {
    if (await safeEq(sessionEmail, c)) isCo = true;
  }
  if (!isMain && !isCo) {
    return Response.json({ ok: false, error: "Unauthorized account." }, { status: 403 });
  }

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const now = Date.now();
  const failKey = `owner_fail:${ip}:${sessionEmail}`;
  const failRec = (await getFailRecord(env, failKey)) || { count: 0, resetAt: now + 15 * 60 * 1000 };
  if (failRec.count >= 5) {
    return Response.json({ ok: false, error: "Too many failed owner passcode attempts. Locked for 15 minutes." }, { status: 429 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const passcode = String(body?.passcode || "");
  const expectedPass = isMain ? ownerPass : coOwnerPass;
  if (!passcode || !expectedPass || !(await safeEq(passcode, expectedPass))) {
    failRec.count += 1;
    await setFailRecord(env, failKey, failRec, Math.ceil((failRec.resetAt - now) / 1000));
    return Response.json({ ok: false, error: `Invalid Owner Passcode (${Math.max(0, 5 - failRec.count)} tries left).` }, { status: 401 });
  }

  await clearFailRecord(env, failKey);

  const role = isMain ? "main" : "coowner";
  const exp = now + 2 * 60 * 60 * 1000;
  const payload = toB64Url(enc.encode(JSON.stringify({ email: sessionEmail, role, exp })));
  const sig = await hmac(payload, env.APP_SECRET);

  return Response.json({ ok: true, role, ownerExp: exp, ownerToken: `${payload}.${sig}` });
}
