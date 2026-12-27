import { json, err, toB64Url, hmacB64Url, getAuthUser } from "../_lib/security.js";

const enc = new TextEncoder();

export async function onRequestGet({ request, env }) {
  const user = await getAuthUser(request, env);
  if (!user || user.legacy) return err("Authentication required.", 401);
  if (!env.STICKORE_DB || !env.APP_SECRET) return err("Server config missing.", 500);

  const url = new URL(request.url);
  const room = String(url.searchParams.get("room") || "").trim();
  if (!room) return err("Missing room.", 400);

  // Verify access in D1 before issuing a WebSocket ticket
  if (room.startsWith("ch:")) {
    const channelId = room.slice(3);
    const ch = await env.STICKORE_DB.prepare("SELECT server_id, is_private FROM channels WHERE id = ?").bind(channelId).first();
    if (!ch) return err("Channel not found.", 404);
    const mem = await env.STICKORE_DB.prepare("SELECT role FROM server_members WHERE server_id = ? AND user_id = ?").bind(ch.server_id, user.id).first();
    if (!mem) return err("Not a member of this server.", 403);
    if (ch.is_private && !["owner", "admin", "moderator"].includes(mem.role)) {
      const perm = await env.STICKORE_DB.prepare("SELECT can_read FROM channel_permissions WHERE channel_id = ? AND role = ?").bind(channelId, mem.role).first();
      if (!perm?.can_read) return err("Access denied to private channel.", 403);
    }
  } else if (room.startsWith("dm:")) {
    const threadId = room.slice(3);
    const t = await env.STICKORE_DB.prepare("SELECT user_a, user_b FROM dm_threads WHERE id = ?").bind(threadId).first();
    if (!t || (t.user_a !== user.id && t.user_b !== user.id)) return err("Access denied to DM thread.", 403);
  } else {
    return err("Invalid room format.", 400);
  }

  const exp = Date.now() + 60 * 1000;
  const payload = toB64Url(enc.encode(JSON.stringify({ room, uid: user.id, uname: user.username, exp })));
  const sig = await hmacB64Url(payload, env.APP_SECRET);

  return json({ ok: true, room, ticket: `${payload}.${sig}`, exp });
}
