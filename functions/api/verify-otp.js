import {
  json, err, toB64Url, fromB64UrlStr, randomHex, sha256Hex, hmacB64Url, hmacHex, safeEq,
  sanitizeUsername, getClientIp, checkOriginCsrf, checkRateLimit,
  createDbSession, buildSessionCookie, writeAuditLog, SESSION_TTL_MS,
} from "../_lib/security.js";

const enc = new TextEncoder();

async function findOrMigrateUser(env, { channel, contact, requestedName }) {
  const email = channel === "email" ? contact : null;
  const phone = channel === "phone" ? contact : null;
  const now = Date.now();

  let user = email
    ? await env.STICKORE_DB.prepare("SELECT * FROM users WHERE email = ?").bind(email).first()
    : await env.STICKORE_DB.prepare("SELECT * FROM users WHERE phone = ?").bind(phone).first();
  if (user) return user;

  // Non-destructive lazy migration from legacy KV users_state
  let legacyRec = null, legacyName = "";
  if (env.STICKORE_KV) {
    try {
      const legacyUsers = (await env.STICKORE_KV.get("users_state", "json")) || {};
      for (const [k, v] of Object.entries(legacyUsers)) {
        if (v && String(v.contact || "").toLowerCase() === contact.toLowerCase()) {
          legacyRec = v; legacyName = k; break;
        }
      }
    } catch {}
  }

  const fallback = email ? email.split("@")[0] : `u_${contact.replace(/\D/g, "").slice(-6)}`;
  let username = sanitizeUsername(requestedName || legacyName || fallback, "creator");
  const exists = await env.STICKORE_DB.prepare("SELECT 1 FROM users WHERE username = ?").bind(username).first();
  if (exists) username = `${username.slice(0, 19)}_${randomHex(2)}`;

  const id = `usr_${randomHex(10)}`;
  const spendable = typeof legacyRec?.stickers === "number" ? Math.max(0, legacyRec.stickers) : 1000;
  const earned = typeof legacyRec?.earnedStickers === "number" ? Math.max(0, legacyRec.earnedStickers) : 0;

  await env.STICKORE_DB.batch([
    env.STICKORE_DB.prepare(
      `INSERT INTO users (id, email, phone, username, auth_provider, is_verified, is_creator_pro, spendable_crowns, earned_crowns, sales_count, tax_paid_total, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, email, phone, username, channel, legacyRec?.isCreatorPro ? 1 : 0, spendable, earned, legacyRec?.salesCount || 0, legacyRec?.taxPaidTotal || 0, now, now),
    env.STICKORE_DB.prepare(
      `INSERT INTO user_profiles (user_id, display_name, bio, persona_roles_json, guild_tags_json, exp_level, hand_data_json, profile_completed, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      id, username, String(legacyRec?.bio || "").slice(0, 140),
      JSON.stringify(Array.isArray(legacyRec?.personaRoles) ? legacyRec.personaRoles : []),
      JSON.stringify(Array.isArray(legacyRec?.guildTags) ? legacyRec.guildTags : []),
      String(legacyRec?.expLevel || "beginner"),
      legacyRec?.hand ? JSON.stringify(legacyRec.hand) : null,
      legacyRec?.profileCompleted ? 1 : 0, now
    ),
  ]);

  return await env.STICKORE_DB.prepare("SELECT * FROM users WHERE id = ?").bind(id).first();
}

export async function onRequestPost({ request, env }) {
  if (!checkOriginCsrf(request, env)) return err("Cross-site request blocked.", 403);
  if (!env.APP_SECRET) return err("Missing APP_SECRET.", 500);

  let body;
  try { body = await request.json(); } catch { return err("Invalid JSON", 400); }

  const channel = body?.channel === "phone" || body?.phone ? "phone" : "email";
  const rawContact = String(body?.contact || body?.phone || body?.email || "").trim();
  const contact = channel === "phone" ? rawContact.replace(/[^\d+]/g, "") : rawContact.toLowerCase();
  const code = String(body?.code || "").trim();
  const requestedName = String(body?.username || "").trim();

  if (!/^\d{6}$/.test(code)) return err("Enter a valid 6-digit code.", 400);

  const ip = getClientIp(request);
  const ipLimit = await checkRateLimit(env, `otp_verify_ip:${ip}`, 12, 15 * 60 * 1000);
  if (!ipLimit.allowed) return err("Too many wrong OTP attempts. Wait 15 minutes.", 429);

  const [payload, sig] = String(body?.challengeToken || "").split(".");
  if (!payload || !sig) return err("Invalid challenge.", 400);
  if (!(await safeEq(sig, await hmacB64Url(payload, env.APP_SECRET)))) return err("Tampered challenge.", 401);

  let data;
  try { data = JSON.parse(fromB64UrlStr(payload)); } catch { return err("Malformed challenge.", 400); }

  const contactHash = await sha256Hex(`${channel}:${contact}`);
  const now = Date.now();
  if (!data?.jti || data.channel !== channel || data.contactHash !== contactHash) {
    return err("Contact mismatch.", 400);
  }
  if (now > data.exp) return err("OTP expired. Please request a new code.", 400);

  const enteredHash = await hmacHex(`${data.jti}:${channel}:${contactHash}:${code}`, env.APP_SECRET);

  // D1 atomic single-use verification path
  let usedD1Otp = false;
  if (env.STICKORE_DB) {
    try {
      const ch = await env.STICKORE_DB.prepare(
        "SELECT id, code_hash, attempts, max_attempts, used_at, expires_at FROM otp_challenges WHERE id = ?"
      ).bind(data.jti).first();
      if (ch) {
        usedD1Otp = true;
        if (ch.used_at) return err("This code has already been used.", 401);
        if (now > ch.expires_at) return err("OTP expired. Please request a new code.", 400);
        if (ch.attempts >= ch.max_attempts) return err("Too many wrong guesses. Request a new code.", 429);

        if (!(await safeEq(enteredHash, ch.code_hash))) {
          await env.STICKORE_DB.prepare("UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = ?").bind(data.jti).run();
          const left = Math.max(0, ch.max_attempts - (ch.attempts + 1));
          return err(left > 0 ? `Incorrect 6-digit code (${left} tries left).` : "Too many wrong guesses. Request a new code.", left > 0 ? 401 : 429);
        }

        // Atomic single-use lock — prevents parallel replay attacks
        const lock = await env.STICKORE_DB.prepare(
          "UPDATE otp_challenges SET used_at = ? WHERE id = ? AND used_at IS NULL"
        ).bind(now, data.jti).run();
        if ((lock.meta?.changes || 0) !== 1) return err("This code has already been used.", 401);
      }
    } catch {}
  }

  // KV fallback if D1 table isn't migrated yet
  if (!usedD1Otp) {
    if (env.STICKORE_KV && (await env.STICKORE_KV.get(`otp_used:${data.jti}`))) {
      return err("This code has already been used.", 401);
    }
    if (!(await safeEq(enteredHash, data.codeHash))) {
      const gLim = await checkRateLimit(env, `otp_jti:${data.jti}`, 5, 600 * 1000);
      return err(gLim.allowed ? "Incorrect 6-digit code." : "Too many wrong guesses. Request a new code.", gLim.allowed ? 401 : 429);
    }
    if (env.STICKORE_KV) await env.STICKORE_KV.put(`otp_used:${data.jti}`, "1", { expirationTtl: 600 });
  }

  const headers = {};
  let user = null;
  if (env.STICKORE_DB) {
    try {
      user = await findOrMigrateUser(env, { channel, contact, requestedName });
      const { rawToken } = await createDbSession(env, user.id, request);
      headers["Set-Cookie"] = buildSessionCookie(rawToken, request);
      await writeAuditLog(env, user.id, "auth.otp_login", channel, "");
    } catch {}
  }

  // Temporary legacy HMAC Bearer token so existing app.js continues working until Batch 6
  const sessionExp = now + SESSION_TTL_MS;
  const sessPayload = toB64Url(enc.encode(JSON.stringify({
    sub: user?.id || `${channel}:${contact}`,
    channel,
    email: channel === "email" ? contact : "",
    phone: channel === "phone" ? contact : "",
    verified: true, iat: now, exp: sessionExp,
  })));
  const sessSig = await hmacB64Url(sessPayload, env.APP_SECRET);

  return json({
    ok: true,
    channel,
    contact,
    email: channel === "email" ? contact : "",
    phone: channel === "phone" ? contact : "",
    username: user?.username || "",
    verified: true,
    sessionExp,
    sessionToken: `${sessPayload}.${sessSig}`,
  }, 200, headers);
}
