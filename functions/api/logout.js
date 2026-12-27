import {
  json, err, checkOriginCsrf, getAuthUser, revokeDbSession, buildClearSessionCookie, writeAuditLog,
} from "../_lib/security.js";

export async function onRequestPost({ request, env }) {
  if (!checkOriginCsrf(request, env)) return err("Cross-site request blocked.", 403);
  const user = await getAuthUser(request, env);
  await revokeDbSession(env, request);
  if (user?.id) await writeAuditLog(env, user.id, "auth.logout", "", "");
  return json({ ok: true }, 200, { "Set-Cookie": buildClearSessionCookie(request) });
}
