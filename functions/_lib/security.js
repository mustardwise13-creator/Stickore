/* =========================================================
   functions/_lib/security.js — Shared Auth, CSRF, D1 & R2 Helpers
   ========================================================= */

const enc = new TextEncoder();
export const SESSION_COOKIE_NAME = "stickore_sid";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const FREE_DAILY_CREDITS = 10;
export const MEMBER_DAILY_CREDITS = 100;

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extraHeaders },
  });
}

export function err(message, status = 400, extra = {}) {
  return json({ ok: false, error: message, ...extra }, status);
}

export function toB64Url(bytes) {
  let bin = "";
  const arr = new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromB64UrlStr(str) {
  const b64 = String(str).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(str).length + 3) % 4);
  return atob(b64);
}

export function randomHex(bytes = 16) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function randomCode(len = 8) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => chars[b % chars.length]).join("");
}

export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", enc.encode(String(text)));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function hmacB64Url(text, secret) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toB64Url(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
}

export async function hmacHex(text, secret) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(text))), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function safeEq(a, b) {
  const ha = await crypto.subtle.digest("SHA-256", enc.encode(String(a)));
  const hb = await crypto.subtle.digest("SHA-256", enc.encode(String(b)));
  return crypto.subtle.timingSafeEqual(ha, hb);
}

export function safeHttpUrl(u) {
  const s = String(u ?? "").trim();
  if (!s) return "";
  if (s.startsWith("#")) return /^#[a-z0-9_-]{1,40}$/i.test(s) ? s : "";
  try {
    const p = new URL(s);
    return p.protocol === "http:" || p.protocol === "https:" ? p.href : "";
  } catch { return ""; }
}

export function sanitizeUsername(raw, fallback = "creator") {
  const s = String(raw || "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 24);
  return s.length >= 2 ? s : fallback;
}

export function todayIstKey() {
  return new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function getClientIp(request) {
  return request.headers.get("CF-Connecting-IP") || "unknown";
}

/* CSRF check for state-changing cookie requests */
export function checkOriginCsrf(request, env) {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;
  const origin = request.headers.get("Origin");
  if (!origin) return true; // Non-browser/same-origin CLI calls carry no Origin header
  const reqOrigin = new URL(request.url).origin;
  if (origin === reqOrigin) return true;
  const allowed = String(env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  return allowed.includes(origin);
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

export function buildSessionCookie(rawToken, request) {
  const isHttps = new URL(request.url).protocol === "https:";
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}; Path=/; HttpOnly; ${isHttps ? "Secure; " : ""}SameSite=Lax; Max-Age=${maxAge}`;
}

export function buildClearSessionCookie(request) {
  const isHttps = new URL(request.url).protocol === "https:";
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; ${isHttps ? "Secure; " : ""}SameSite=Lax; Max-Age=0`;
}

export async function createDbSession(env, userId, request) {
  const rawToken = randomHex(32);
  const tokenHash = await sha256Hex(rawToken);
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  const id = `ses_${randomHex(10)}`;
  const ua = String(request.headers.get("User-Agent") || "").slice(0, 180);
  await env.STICKORE_DB.prepare(
    "INSERT INTO sessions (id, user_id, token_hash, expires_at, user_agent, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).bind(id, userId, tokenHash, expiresAt, ua, now).run();
  return { rawToken, expiresAt, sessionId: id };
}

export async function revokeDbSession(env, request) {
  const cookies = parseCookies(request.headers.get("Cookie"));
  const raw = cookies[SESSION_COOKIE_NAME];
  if (!raw || !env.STICKORE_DB) return;
  const hash = await sha256Hex(raw);
  await env.STICKORE_DB.prepare("UPDATE sessions SET revoked_at = ? WHERE token_hash = ?").bind(Date.now(), hash).run();
}

/* Supports D1 HttpOnly cookie sessions (primary) + legacy Bearer HMAC tokens during migration */
export async function getAuthUser(request, env) {
  const cookies = parseCookies(request.headers.get("Cookie"));
  const cookieTok = cookies[SESSION_COOKIE_NAME];

  if (cookieTok && env.STICKORE_DB) {
    const tokenHash = await sha256Hex(cookieTok);
    const row = await env.STICKORE_DB.prepare(
      `SELECT u.id, u.email, u.phone, u.username, u.is_verified, u.is_creator_pro,
              u.spendable_crowns, u.earned_crowns, u.pending_payout_crowns, u.sales_count, u.tax_paid_total,
              s.id AS session_id, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ?`
    ).bind(tokenHash, Date.now()).first();
    if (row) return row;
  }

  // Fallback for legacy HMAC Bearer tokens (keeps existing logged-in browsers working during rollout)
  if (env.APP_SECRET) {
    const auth = request.headers.get("Authorization") || "";
    const bearer = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    if (bearer) {
      const [payload, sig] = bearer.split(".");
      if (payload && sig && (await safeEq(sig, await hmacB64Url(payload, env.APP_SECRET)))) {
        try {
          const data = JSON.parse(fromB64UrlStr(payload));
          if (data?.verified && typeof data.exp === "number" && Date.now() < data.exp) {
            if (env.STICKORE_DB && data.email) {
              const row = await env.STICKORE_DB.prepare("SELECT * FROM users WHERE email = ?").bind(data.email.toLowerCase()).first();
              if (row) return row;
            }
            return { id: data.sub, email: data.email || "", phone: data.phone || "", username: (data.email || "").split("@")[0] || "creator", is_verified: 1, legacy: true };
          }
        } catch {}
      }
    }
  }
  return null;
}

export async function isOwnerEmail(email, env) {
  const e = String(email || "").trim().toLowerCase();
  if (!e) return false;
  const owner = String(env.OWNER_EMAIL || "").trim().toLowerCase();
  if (owner && (await safeEq(e, owner))) return true;
  const co = String(env.COOWNER_EMAILS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  for (const c of co) { if (await safeEq(e, c)) return true; }
  return false;
}

export async function verifyOwnerToken(request, user, env) {
  if (!user?.email || !(await isOwnerEmail(user.email, env)) || !env.APP_SECRET) return null;
  const tok = request.headers.get("X-Owner-Token") || "";
  const [payload, sig] = tok.split(".");
  if (!payload || !sig) return null;
  if (!(await safeEq(sig, await hmacB64Url(payload, env.APP_SECRET)))) return null;
  try {
    const data = JSON.parse(fromB64UrlStr(payload));
    if (typeof data.exp !== "number" || Date.now() >= data.exp) return null;
    if (!(await safeEq(data.email || "", user.email))) return null;
    return data;
  } catch { return null; }
}

/* Rate limiting using KV with D1 fallback */
export async function checkRateLimit(env, key, maxHits, windowMs) {
  const now = Date.now();
  if (env.STICKORE_KV) {
    const cur = await env.STICKORE_KV.get(`rl:${key}`, "json");
    const rec = cur && cur.resetAt > now ? cur : { count: 0, resetAt: now + windowMs };
    if (rec.count >= maxHits) return { allowed: false, retryAfter: Math.ceil((rec.resetAt - now) / 1000) };
    rec.count += 1;
    await env.STICKORE_KV.put(`rl:${key}`, JSON.stringify(rec), { expirationTtl: Math.max(60, Math.ceil((rec.resetAt - now) / 1000)) });
    return { allowed: true };
  }
  if (env.STICKORE_DB) {
    const cur = await env.STICKORE_DB.prepare("SELECT count, reset_at FROM rate_limits WHERE key = ?").bind(key).first();
    if (cur && cur.reset_at > now) {
      if (cur.count >= maxHits) return { allowed: false, retryAfter: Math.ceil((cur.reset_at - now) / 1000) };
      await env.STICKORE_DB.prepare("UPDATE rate_limits SET count = count + 1 WHERE key = ?").bind(key).run();
    } else {
      await env.STICKORE_DB.prepare(
        "INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, reset_at = excluded.reset_at"
      ).bind(key, now + windowMs).run();
    }
  }
  return { allowed: true };
}

/* Short-lived signed R2 download tokens (5-minute expiry) */
export async function signDownloadToken(r2Key, userId, secret, ttlMs = 5 * 60 * 1000) {
  const payload = toB64Url(enc.encode(JSON.stringify({ k: r2Key, u: userId, exp: Date.now() + ttlMs })));
  const sig = await hmacB64Url(payload, secret);
  return `${payload}.${sig}`;
}

export async function verifyDownloadToken(token, secret) {
  const [payload, sig] = String(token || "").split(".");
  if (!payload || !sig || !secret) return null;
  if (!(await safeEq(sig, await hmacB64Url(payload, secret)))) return null;
  try {
    const data = JSON.parse(fromB64UrlStr(payload));
    if (!data?.k || !data?.u || typeof data.exp !== "number" || Date.now() >= data.exp) return null;
    return data;
  } catch { return null; }
}

const ALLOWED_PRODUCT_EXTS = new Set(["png", "jpg", "jpeg", "webp", "gif", "pdf", "zip", "json", "css", "md", "txt", "mp3", "wav", "ogg", "mp4", "webm"]);
const BLOCKED_EXTS = new Set(["exe", "bat", "cmd", "sh", "ps1", "msi", "dmg", "apk", "scr", "php", "jsp", "svg", "html", "htm"]);

export function validateUploadFile(file, maxBytes = 25 * 1024 * 1024) {
  if (!file || typeof file.size !== "number" || !file.name) return { ok: false, error: "Missing file." };
  if (file.size <= 0 || file.size > maxBytes) return { ok: false, error: `File must be between 1 byte and ${Math.round(maxBytes / 1024 / 1024)} MB.` };
  const ext = file.name.split(".").pop().toLowerCase();
  if (BLOCKED_EXTS.has(ext) || !ALLOWED_PRODUCT_EXTS.has(ext)) {
    return { ok: false, error: `File type .${ext} is not allowed for security reasons.` };
  }
  return { ok: true, ext, safeName: file.name.replace(/[^\w.\-]/g, "_").slice(0, 100) };
}

export async function hasActiveMembershipD1(env, userId) {
  const now = Date.now();
  const solo = await env.STICKORE_DB.prepare(
    "SELECT 1 FROM memberships WHERE user_id = ? AND status = 'active' AND expires_at > ? LIMIT 1"
  ).bind(userId, now).first();
  if (solo) return true;
  const grp = await env.STICKORE_DB.prepare(
    `SELECT 1 FROM circle_members cm
     JOIN circles c ON c.id = cm.circle_id
     WHERE cm.user_id = ? AND c.active = 1 AND (c.expires_at IS NULL OR c.expires_at > ?) LIMIT 1`
  ).bind(userId, now).first();
  return Boolean(grp);
}

export async function consumeDailyCreditsD1(env, userId, amount = 1) {
  const dateKey = todayIstKey();
  const member = await hasActiveMembershipD1(env, userId);
  const limit = member ? MEMBER_DAILY_CREDITS : FREE_DAILY_CREDITS;
  await env.STICKORE_DB.prepare(
    "INSERT OR IGNORE INTO daily_credits (user_id, date_key, used_credits) VALUES (?, ?, 0)"
  ).bind(userId, dateKey).run();
  const res = await env.STICKORE_DB.prepare(
    "UPDATE daily_credits SET used_credits = used_credits + ? WHERE user_id = ? AND date_key = ? AND used_credits + ? <= ?"
  ).bind(amount, userId, dateKey, amount, limit).run();
  const row = await env.STICKORE_DB.prepare(
    "SELECT used_credits FROM daily_credits WHERE user_id = ? AND date_key = ?"
  ).bind(userId, dateKey).first();
  const used = Number(row?.used_credits) || 0;
  return {
    ok: (res.meta?.changes || 0) > 0,
    date: dateKey, used, limit, remaining: Math.max(0, limit - used), member,
  };
}

export async function createNotification(env, userId, kind, title, body = "", link = "") {
  if (!env.STICKORE_DB || !userId) return;
  await env.STICKORE_DB.prepare(
    "INSERT INTO notifications (id, user_id, kind, title, body, link, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).bind(`ntf_${randomHex(8)}`, userId, kind, String(title).slice(0, 120), String(body).slice(0, 240), safeHttpUrl(link), Date.now()).run();
}

export async function writeAuditLog(env, actorId, action, target = "", details = "") {
  if (!env.STICKORE_DB) return;
  await env.STICKORE_DB.prepare(
    "INSERT INTO audit_logs (id, actor_id, action, target, details, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).bind(`aud_${randomHex(8)}`, actorId || null, String(action).slice(0, 80), String(target).slice(0, 120), String(details).slice(0, 300), Date.now()).run();
}
