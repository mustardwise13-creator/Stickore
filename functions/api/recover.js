import {
  json, err, randomCode, randomHex, sha256Hex, getClientIp, checkOriginCsrf,
  checkRateLimit, getAuthUser, createDbSession, buildSessionCookie, writeAuditLog,
} from "../_lib/security.js";

export async function onRequestPost({ request, env }) {
  if (!checkOriginCsrf(request, env)) return err("Cross-site request blocked.", 403);
  if (!env.STICKORE_DB) return err("D1 database (STICKORE_DB) required for recovery codes.", 501);

  const action = new URL(request.url).searchParams.get("action") || "redeem";

  // Authenticated: generate 8 fresh single-use recovery codes (shown ONCE)
  if (action === "generate") {
    const user = await getAuthUser(request, env);
    if (!user || user.legacy) return err("Sign in first to generate recovery codes.", 401);

    const now = Date.now();
    const plainCodes = [];
    const stmts = [
      env.STICKORE_DB.prepare("DELETE FROM recovery_codes WHERE user_id = ? AND used_at IS NULL").bind(user.id),
    ];
    for (let i = 0; i < 8; i++) {
      const code = `${randomCode(4)}-${randomCode(4)}`;
      plainCodes.push(code);
      const codeHash = await sha256Hex(`${user.id}:${code}`);
      stmts.push(
        env.STICKORE_DB.prepare("INSERT INTO recovery_codes (id, user_id, code_hash, created_at) VALUES (?, ?, ?, ?)")
          .bind(`rec_${randomHex(8)}`, user.id, codeHash, now)
      );
    }
    await env.STICKORE_DB.batch(stmts);
    await writeAuditLog(env, user.id, "auth.recovery_generated", "", "");
    return json({ ok: true, recoveryCodes: plainCodes, warning: "Save these codes safely. Each works once and cannot be shown again." });
  }

  // Unauthenticated: redeem a recovery code (enumeration-safe generic errors)
  const ip = getClientIp(request);
  const lim = await checkRateLimit(env, `recover_ip:${ip}`, 6, 15 * 60 * 1000);
  if (!lim.allowed) return err("Too many recovery attempts. Wait 15 minutes.", 429);

  let body;
  try { body = await request.json(); } catch { return err("Invalid JSON", 400); }

  const email = String(body?.email || "").trim().toLowerCase();
  const code = String(body?.recoveryCode || "").trim().toUpperCase();
  if (!email || !/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) return err("Invalid recovery details.", 401);

  const user = await env.STICKORE_DB.prepare("SELECT * FROM users WHERE email = ?").bind(email).first();
  if (!user) return err("Invalid recovery details.", 401);

  const codeHash = await sha256Hex(`${user.id}:${code}`);
  const now = Date.now();
  const res = await env.STICKORE_DB.prepare(
    "UPDATE recovery_codes SET used_at = ? WHERE user_id = ? AND code_hash = ? AND used_at IS NULL"
  ).bind(now, user.id, codeHash).run();
  if ((res.meta?.changes || 0) !== 1) return err("Invalid recovery details.", 401);

  const { rawToken } = await createDbSession(env, user.id, request);
  await writeAuditLog(env, user.id, "auth.recovery_redeemed", ip, "");
  return json(
    { ok: true, username: user.username, email: user.email, verified: true },
    200,
    { "Set-Cookie": buildSessionCookie(rawToken, request) }
  );
}
