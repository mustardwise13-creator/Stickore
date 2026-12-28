import { json, err, checkOriginCsrf, getAuthUser } from "../_lib/security.js";

export async function onRequestGet({ request, env }) {
  const user = await getAuthUser(request, env);
  if (!user || user.legacy) return err("Authentication required.", 401);
  if (!env.STICKORE_DB) return err("STICKORE_DB not bound.", 501);

  const url = new URL(request.url);
  const unreadOnly = url.searchParams.get("unreadOnly") === "1";
  const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get("limit") || "30", 10)));

  const rows = await env.STICKORE_DB.prepare(
    `SELECT id, kind, title, body, link, read_at, created_at
     FROM notifications
     WHERE user_id = ? ${unreadOnly ? "AND read_at IS NULL" : ""}
     ORDER BY created_at DESC LIMIT ?`
  ).bind(user.id, limit).all();

  const unread = await env.STICKORE_DB.prepare(
    "SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND read_at IS NULL"
  ).bind(user.id).first();

  return json({
    ok: true,
    unreadCount: Number(unread?.cnt) || 0,
    notifications: rows.results || [],
  });
}

export async function onRequestPost({ request, env }) {
  if (!checkOriginCsrf(request, env)) return err("Cross-site request blocked.", 403);
  const user = await getAuthUser(request, env);
  if (!user || user.legacy) return err("Authentication required.", 401);
  if (!env.STICKORE_DB) return err("STICKORE_DB not bound.", 501);

  let body;
  try { body = await request.json(); } catch { return err("Invalid JSON", 400); }

  const action = String(body?.action || "markRead");
  const now = Date.now();

  if (action === "markRead") {
    const id = String(body?.id || "").trim();
    if (id) {
      await env.STICKORE_DB.prepare(
        "UPDATE notifications SET read_at = COALESCE(read_at, ?) WHERE id = ? AND user_id = ?"
      ).bind(now, id, user.id).run();
    } else {
      await env.STICKORE_DB.prepare(
        "UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL"
      ).bind(now, user.id).run();
    }
    const unread = await env.STICKORE_DB.prepare(
      "SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND read_at IS NULL"
    ).bind(user.id).first();
    return json({ ok: true, unreadCount: Number(unread?.cnt) || 0 });
  }

  if (action === "delete") {
    const id = String(body?.id || "").trim();
    if (!id) return err("Missing notification id.", 400);
    await env.STICKORE_DB.prepare(
      "DELETE FROM notifications WHERE id = ? AND user_id = ?"
    ).bind(id, user.id).run();
    return json({ ok: true });
  }

  return err("Invalid action.", 400);
}
