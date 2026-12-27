import {
  json, err, toB64Url, randomHex, hmacB64Url, sanitizeUsername,
  checkOriginCsrf, createDbSession, buildSessionCookie, writeAuditLog, SESSION_TTL_MS,
} from "../_lib/security.js";

const enc = new TextEncoder();

export async function onRequestGet({ env }) {
  return json({ ok: true, googleClientId: String(env.GOOGLE_CLIENT_ID || "").trim() });
}

export async function onRequestPost({ request, env }) {
  if (!checkOriginCsrf(request, env)) return err("Cross-site request blocked.", 403);

  const expectedAud = String(env.GOOGLE_CLIENT_ID || "").trim();
  if (!expectedAud) return err("Google login is disabled: GOOGLE_CLIENT_ID is not configured.", 503);
  if (!env.APP_SECRET) return err("Missing APP_SECRET in Cloudflare.", 500);

  let body;
  try { body = await request.json(); } catch { return err("Invalid JSON", 400); }

  const credential = String(body?.credential || "").trim();
  if (!credential) return err("Missing Google credential token.", 400);

  const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
  if (!verifyRes.ok) return err("Google token verification failed.", 401);

  const info = await verifyRes.json();
  if (info.aud !== expectedAud) return err("Google Client ID mismatch.", 401);
  if (info.iss !== "https://accounts.google.com" && info.iss !== "accounts.google.com") return err("Invalid Google token issuer.", 401);
  if (Number(info.exp) * 1000 <= Date.now()) return err("Google token expired.", 401);
  if (info.email_verified !== "true" && info.email_verified !== true) return err("Google email is not verified.", 403);

  const email = String(info.email || "").trim().toLowerCase();
  const now = Date.now();
  const headers = {};
  let user = null;

  if (env.STICKORE_DB) {
    try {
      user = await env.STICKORE_DB.prepare("SELECT * FROM users WHERE email = ?").bind(email).first();
      if (!user) {
        let username = sanitizeUsername(email.split("@")[0], "creator");
        const exists = await env.STICKORE_DB.prepare("SELECT 1 FROM users WHERE username = ?").bind(username).first();
        if (exists) username = `${username.slice(0, 19)}_${randomHex(2)}`;
        const id = `usr_${randomHex(10)}`;
        await env.STICKORE_DB.batch([
          env.STICKORE_DB.prepare(
            "INSERT INTO users (id, email, username, auth_provider, is_verified, created_at, updated_at) VALUES (?, ?, ?, 'google', 1, ?, ?)"
          ).bind(id, email, username, now, now),
          env.STICKORE_DB.prepare(
            "INSERT INTO user_profiles (user_id, display_name, updated_at) VALUES (?, ?, ?)"
          ).bind(id, String(info.name || username).slice(0, 60), now),
        ]);
        user = await env.STICKORE_DB.prepare("SELECT * FROM users WHERE id = ?").bind(id).first();
      }
      const { rawToken } = await createDbSession(env, user.id, request);
      headers["Set-Cookie"] = buildSessionCookie(rawToken, request);
      await writeAuditLog(env, user.id, "auth.google_login", "google", "");
    } catch {}
  }

  const sessionExp = now + SESSION_TTL_MS;
  const sessPayload = toB64Url(enc.encode(JSON.stringify({
    sub: user?.id || `google:${email}`,
    channel: "google", email, phone: "", verified: true, iat: now, exp: sessionExp,
  })));
  const sessSig = await hmacB64Url(sessPayload, env.APP_SECRET);

  return json({
    ok: true, email, username: user?.username || "", name: String(info.name || ""),
    verified: true, sessionExp, sessionToken: `${sessPayload}.${sessSig}`,
  }, 200, headers);
}
