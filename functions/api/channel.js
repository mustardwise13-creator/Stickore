import { json, err, randomHex, checkOriginCsrf, getAuthUser } from "../_lib/security.js";

export async function onRequestGet({ request, env }) {
  const user = await getAuthUser(request, env);
  if (!user || user.legacy) return err("Authentication required.", 401);
  if (!env.STICKORE_DB) return err("STICKORE_DB not bound.", 501);

  const serverId = new URL(request.url).searchParams.get("serverId") || "";
  const mem = await env.STICKORE_DB.prepare("SELECT role FROM server_members WHERE server_id = ? AND user_id = ?").bind(serverId, user.id).first();
  if (!mem) return err("Join this server first.", 403);

  const isStaff = ["owner", "admin", "moderator"].includes(mem.role);
  const rows = await env.STICKORE_DB.prepare(
    `SELECT c.id, c.server_id, c.slug, c.description, c.is_private, c.position,
            cp.can_read, cp.can_write, cp.can_pin, cp.can_manage,
            (SELECT COUNT(*) FROM messages m
             LEFT JOIN read_cursors rc ON rc.user_id = ? AND rc.scope_type = 'channel' AND rc.scope_id = c.id
             WHERE m.channel_id = c.id AND m.deleted_at IS NULL AND m.parent_message_id IS NULL
               AND m.created_at > COALESCE(rc.last_read_at, 0)) AS unread_count
     FROM channels c
     LEFT JOIN channel_permissions cp ON cp.channel_id = c.id AND cp.role = ?
     WHERE c.server_id = ?
     ORDER BY c.position ASC, c.created_at ASC`
  ).bind(user.id, mem.role, serverId).all();

  const visible = (rows.results || []).filter((c) => isStaff || !c.is_private || c.can_read === 1);
  return json({ ok: true, myRole: mem.role, channels: visible });
}

export async function onRequestPost({ request, env }) {
  if (!checkOriginCsrf(request, env)) return err("Cross-site request blocked.", 403);
  const user = await getAuthUser(request, env);
  if (!user || user.legacy) return err("Authentication required.", 401);
  if (!env.STICKORE_DB) return err("STICKORE_DB not bound.", 501);

  let body;
  try { body = await request.json(); } catch { return err("Invalid JSON", 400); }

  const action = String(body?.action || "create");
  const serverId = String(body?.serverId || "");
  const mem = await env.STICKORE_DB.prepare("SELECT role FROM server_members WHERE server_id = ? AND user_id = ?").bind(serverId, user.id).first();
  if (!mem || !["owner", "admin"].includes(mem.role)) return err("Only owner/admin can manage channels.", 403);

  if (action === "create") {
    const slug = String(body?.slug || "").trim().toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 32);
    if (slug.length < 2) return err("Invalid channel slug.", 400);
    const desc = String(body?.description || "").trim().slice(0, 140);
    const isPrivate = body?.isPrivate ? 1 : 0;
    const pos = Math.max(0, parseInt(body?.position || "99", 10));
    const id = `ch_${randomHex(8)}`;
    await env.STICKORE_DB.prepare(
      "INSERT INTO channels (id, server_id, slug, description, is_private, position, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).bind(id, serverId, slug, desc, isPrivate, pos, Date.now()).run();
    return json({ ok: true, channelId: id });
  }

  if (action === "update") {
    const channelId = String(body?.channelId || "");
    const desc = String(body?.description || "").trim().slice(0, 140);
    const isPrivate = body?.isPrivate ? 1 : 0;
    const pos = Math.max(0, parseInt(body?.position || "0", 10));
    await env.STICKORE_DB.prepare(
      "UPDATE channels SET description = ?, is_private = ?, position = ? WHERE id = ? AND server_id = ?"
    ).bind(desc, isPrivate, pos, channelId, serverId).run();
    return json({ ok: true });
  }

  if (action === "setPermission") {
    const channelId = String(body?.channelId || "");
    const role = ["moderator", "booster", "member"].includes(body?.role) ? body.role : "";
    if (!role) return err("Invalid role.", 400);
    await env.STICKORE_DB.prepare(
      `INSERT INTO channel_permissions (channel_id, role, can_read, can_write, can_pin, can_manage)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(channel_id, role) DO UPDATE SET
         can_read = excluded.can_read, can_write = excluded.can_write, can_pin = excluded.can_pin, can_manage = excluded.can_manage`
    ).bind(channelId, role, body.canRead ? 1 : 0, body.canWrite ? 1 : 0, body.canPin ? 1 : 0, body.canManage ? 1 : 0).run();
    return json({ ok: true });
  }

  if (action === "delete") {
    const channelId = String(body?.channelId || "");
    await env.STICKORE_DB.prepare("DELETE FROM channels WHERE id = ? AND server_id = ?").bind(channelId, serverId).run();
    return json({ ok: true });
  }

  return err("Invalid action.", 400);
}
