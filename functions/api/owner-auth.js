import {
  json, err, toB64Url, hmacB64Url, safeEq, getClientIp,
  checkOriginCsrf, checkRateLimit, getAuthUser, isOwnerEmail, writeAuditLog,
} from "../_lib/security.js";

const enc = new TextEncoder();

export async function onRequestPost({ request, env }) {
  if (!checkOriginCsrf(request, env)) return err("Cross-site request blocked.", 403);

  const ownerEmail = String(env.OWNER_EMAIL || "").trim().toLowerCase();
  const ownerPass = String(env.OWNER_PASS || "");
  const coOwnerPass = String(env.COOWNER_PASS || env.OWNER_PASS || "");
  if (!env.APP_SECRET || !ownerEmail || !ownerPass) return err("Owner env vars missing in Cloudflare.", 500);

  const user = await getAuthUser(request, env);
  if (!user || !user.email) return err("Valid verified email session required first.", 401);

  const sessionEmail = String(user.email).trim().toLowerCase();
  if (!(await isOwnerEmail(sessionEmail, env))) return err("Unauthorized account.", 403);

  const isMain = await safeEq(sessionEmail, ownerEmail);
  const ip = getClientIp(request);
  const lim = await checkRateLimit(env, `owner_fail:${ip}:${sessionEmail}`, 5, 15 * 60 * 1000);
  if (!lim.allowed) return err("Too many owner passcode attempts. Locked for 15 minutes.", 429);

  let body;
  try { body = await request.json(); } catch { return err("Invalid JSON", 400); }

  const passcode = String(body?.passcode || "");
  const expected = isMain ? ownerPass : coOwnerPass;
  if (!passcode || !expected || !(await safeEq(passcode, expected))) {
    await writeAuditLog(env, user.id, "owner.unlock_failed", sessionEmail, ip);
    return err("Invalid Owner Passcode.", 401);
  }

  // Clear fail counter in KV when unlocked
  if (env.STICKORE_KV) await env.STICKORE_KV.delete(`rl:owner_fail:${ip}:${sessionEmail}`);

  const role = isMain ? "main" : "coowner";
  const exp = Date.now() + 2 * 60 * 60 * 1000;
  const payload = toB64Url(enc.encode(JSON.stringify({ email: sessionEmail, role, exp })));
  const sig = await hmacB64Url(payload, env.APP_SECRET);

  await writeAuditLog(env, user.id, "owner.unlock_ok", role, "");
  return json({ ok: true, role, ownerExp: exp, ownerToken: `${payload}.${sig}` });
}
