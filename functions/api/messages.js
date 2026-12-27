import {
  json, err, randomHex, checkOriginCsrf, checkRateLimit,
  getAuthUser, createNotification,
} from "../_lib/security.js";

async function checkChannelAccess(env, userId, channelId, needWrite = false) {
  const ch = await env.STICKORE_DB.prepare("SELECT * FROM channels WHERE id = ?").bind(channelId).first();
  if (!ch) return { error: err("Channel not found.", 404) };
  const mem = await env.STICKORE_DB.prepare("SELECT role FROM server_members WHERE server_id = ? AND user_id = ?").bind(ch.server_id, userId).first();
  if (!mem) return { error: err("Not a member of this server.", 403) };
  const isStaff = ["owner", "admin", "moderator"].includes(mem.role);
  if (!isStaff && (ch.is_private || needWrite)) {
    const perm = await env.STICKORE_DB.prepare("SELECT * FROM channel_permissions WHERE channel_id = ? AND role = ?").bind(channelId, mem.role).first();
    if (ch.is_private && !perm?.can_read) return { error: err("No access to this private channel.", 403) };
    if (needWrite && perm && !perm.can_write) return { error: err("Read-only channel for your role.", 403) };
  }
  return { ch, mem, isStaff };
}

async function broadcastRoom(env, room, event) {
  if (!env.REALTIME_SERVICE || !env.REALTIME_INTERNAL_SECRET) return;
  try {
    await env.REALTIME_SERVICE.fetch(`https://internal/broadcast?room=${encodeURIComponent(room)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Internal-Secret": env.REALTIME_INTERNAL_SECRET },
      body: JSON.stringify(event),
    });
  } catch {}
}

export async function onRequestGet({ request, env }) {
  const user = await getAuthUser(request, env);
  if (!user || user.legacy) return err("Authentication required.", 401);
  if (!env.STICKORE_DB) return err("STICKORE_DB not bound.", 501);

  const url = new URL(request.url);
  const channelId = url.searchParams.get("channelId") || "";
  const parentId = url.searchParams.get("parentId") || "";
  const before = Number(url.searchParams.get("before") || 0);
  const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get("limit") || "50", 10)));

  const access = await checkChannelAccess(env, user.id, channelId, false);
  if (access.error) return access.error;

  const query = parentId
    ? await env.STICKORE_DB.prepare(
        `SELECT m.id, m.channel_id, m.author_id, m.parent_message_id, m.body, m.pinned, m.edited_at, m.created_at,
                u.username AS author_name
         FROM messages m JOIN users u ON u.id = m.author_id
         WHERE m.channel_id = ? AND m.parent_message_id = ? AND m.deleted_at IS NULL
         ORDER BY m.created_at ASC LIMIT ?`
      ).bind(channelId, parentId, limit).all()
    : await env.STICKORE_DB.prepare(
        `SELECT m.id, m.channel_id, m.author_id, m.body, m.pinned, m.edited_at, m.bounty_crowns, m.bounty_awarded_at, m.created_at,
                u.username AS author_name,
                (SELECT COUNT(*) FROM messages r WHERE r.parent_message_id = m.id AND r.deleted_at IS NULL) AS reply_count
         FROM messages m JOIN users u ON u.id = m.author_id
         WHERE m.channel_id = ? AND m.parent_message_id IS NULL AND m.deleted_at IS NULL
           AND (? = 0 OR m.created_at < ?)
         ORDER BY m.created_at DESC LIMIT ?`
      ).bind(channelId, before, before, limit).all();

  const msgs = query.results || [];
  const nextCursor = msgs.length === limit ? msgs[msgs.length - 1].created_at : null;

  // Fetch grouped reactions for returned page
  const ids = msgs.map((m) => m.id);
  const rxMap = {};
  if (ids.length) {
    const placeholders = ids.map(() => "?").join(",");
    const rx = await env.STICKORE_DB.prepare(
      `SELECT message_id, reaction, COUNT(*) AS cnt, MAX(CASE WHEN user_id = ? THEN 1 ELSE 0 END) AS mine
       FROM message_reactions WHERE message_id IN (${placeholders}) GROUP BY message_id, reaction`
    ).bind(user.id, ...ids).all();
    for (const r of rx.results || []) {
      if (!rxMap[r.message_id]) rxMap[r.message_id] = [];
      rxMap[r.message_id].push({ reaction: r.reaction, count: r.cnt, mine: Boolean(r.mine) });
    }
  }

  return json({
    ok: true,
    nextCursor,
    messages: msgs.map((m) => ({ ...m, reactions: rxMap[m.id] || [] })),
  });
}

export async function onRequestPost({ request, env }) {
  if (!checkOriginCsrf(request, env)) return err("Cross-site request blocked.", 403);
  const user = await getAuthUser(request, env);
  if (!user || user.legacy) return err("Authentication required.", 401);
  if (!env.STICKORE_DB) return err("STICKORE_DB not bound.", 501);

  let body;
  try { body = await request.json(); } catch { return err("Invalid JSON", 400); }

  const action = String(body?.action || "send");
  const now = Date.now();

  if (action === "send") {
    const spam = await checkRateLimit(env, `msg:${user.id}`, 15, 10 * 1000);
    if (!spam.allowed) return err("Slow down — too many messages.", 429);

    const channelId = String(body?.channelId || "");
    const parentId = body?.parentMessageId ? String(body.parentMessageId) : null;
    const text = String(body?.body || "").trim().slice(0, 2000);
    if (!text) return err("Message cannot be empty.", 400);

    const access = await checkChannelAccess(env, user.id, channelId, true);
    if (access.error) return access.error;

    const msgId = `msg_${randomHex(8)}`;
    await env.STICKORE_DB.prepare(
      "INSERT INTO messages (id, server_id, channel_id, author_id, parent_message_id, body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).bind(msgId, access.ch.server_id, channelId, user.id, parentId, text, now).run();

    // Update sender's own read cursor
    await env.STICKORE_DB.prepare(
      `INSERT INTO read_cursors (user_id, scope_type, scope_id, last_read_at) VALUES (?, 'channel', ?, ?)
       ON CONFLICT(user_id, scope_type, scope_id) DO UPDATE SET last_read_at = excluded.last_read_at`
    ).bind(user.id, channelId, now).run();

    // Notify @mentioned members inside the same server
    const mentions = Array.from(new Set((text.match(/@([a-z0-9_]{2,24})/gi) || []).map((m) => m.slice(1).toLowerCase())));
    for (const uname of mentions.slice(0, 5)) {
      const target = await env.STICKORE_DB.prepare(
        "SELECT u.id FROM users u JOIN server_members sm ON sm.user_id = u.id WHERE u.username = ? AND sm.server_id = ?"
      ).bind(uname, access.ch.server_id).first();
      if (target && target.id !== user.id) {
        await createNotification(env, target.id, "mention", `@${user.username} mentioned you in #${access.ch.slug}`, text.slice(0, 120), "#servers");
      }
    }

    const msg = { id: msgId, channel_id: channelId, author_id: user.id, author_name: user.username, parent_message_id: parentId, body: text, pinned: 0, created_at: now, reactions: [] };
    await broadcastRoom(env, `ch:${channelId}`, { type: "message:new", message: msg });
    return json({ ok: true, message: msg });
  }

  if (action === "edit") {
    const messageId = String(body?.messageId || ""), text = String(body?.body || "").trim().slice(0, 2000);
    if (!text) return err("Message cannot be empty.", 400);
    const m = await env.STICKORE_DB.prepare("SELECT channel_id, author_id FROM messages WHERE id = ? AND deleted_at IS NULL").bind(messageId).first();
    if (!m || m.author_id !== user.id) return err("Cannot edit this message.", 403);
    await env.STICKORE_DB.prepare("UPDATE messages SET body = ?, edited_at = ? WHERE id = ?").bind(text, now, messageId).run();
    await broadcastRoom(env, `ch:${m.channel_id}`, { type: "message:edit", messageId, body: text, edited_at: now });
    return json({ ok: true });
  }

  if (action === "delete") {
    const messageId = String(body?.messageId || "");
    const m = await env.STICKORE_DB.prepare("SELECT channel_id, server_id, author_id FROM messages WHERE id = ? AND deleted_at IS NULL").bind(messageId).first();
    if (!m) return err("Message not found.", 404);
    const mem = await env.STICKORE_DB.prepare("SELECT role FROM server_members WHERE server_id = ? AND user_id = ?").bind(m.server_id, user.id).first();
    if (m.author_id !== user.id && !["owner", "admin", "moderator"].includes(mem?.role)) return err("Forbidden.", 403);
    await env.STICKORE_DB.prepare("UPDATE messages SET deleted_at = ? WHERE id = ?").bind(now, messageId).run();
    await broadcastRoom(env, `ch:${m.channel_id}`, { type: "message:delete", messageId });
    return json({ ok: true });
  }

  if (action === "react") {
    const messageId = String(body?.messageId || ""), reaction = String(body?.reaction || "").trim().slice(0, 16);
    if (!reaction) return err("Invalid reaction.", 400);
    const m = await env.STICKORE_DB.prepare("SELECT channel_id FROM messages WHERE id = ? AND deleted_at IS NULL").bind(messageId).first();
    if (!m) return err("Message not found.", 404);
    const access = await checkChannelAccess(env, user.id, m.channel_id, false);
    if (access.error) return access.error;
    const existing = await env.STICKORE_DB.prepare("SELECT 1 FROM message_reactions WHERE message_id = ? AND user_id = ? AND reaction = ?").bind(messageId, user.id, reaction).first();
    if (existing) await env.STICKORE_DB.prepare("DELETE FROM message_reactions WHERE message_id = ? AND user_id = ? AND reaction = ?").bind(messageId, user.id, reaction).run();
    else await env.STICKORE_DB.prepare("INSERT INTO message_reactions (message_id, user_id, reaction, created_at) VALUES (?, ?, ?, ?)").bind(messageId, user.id, reaction, now).run();
    await broadcastRoom(env, `ch:${m.channel_id}`, { type: "message:react", messageId, reaction, userId: user.id, active: !existing });
    return json({ ok: true, active: !existing });
  }

  if (action === "pin") {
    const messageId = String(body?.messageId || "");
    const m = await env.STICKORE_DB.prepare("SELECT channel_id, server_id, pinned FROM messages WHERE id = ? AND deleted_at IS NULL").bind(messageId).first();
    if (!m) return err("Message not found.", 404);
    const mem = await env.STICKORE_DB.prepare("SELECT role FROM server_members WHERE server_id = ? AND user_id = ?").bind(m.server_id, user.id).first();
    if (!["owner", "admin", "moderator"].includes(mem?.role)) return err("Only staff can pin messages.", 403);
    const nextPin = m.pinned ? 0 : 1;
    await env.STICKORE_DB.prepare("UPDATE messages SET pinned = ? WHERE id = ?").bind(nextPin, messageId).run();
    return json({ ok: true, pinned: Boolean(nextPin) });
  }

  if (action === "markRead") {
    const channelId = String(body?.channelId || "");
    const access = await checkChannelAccess(env, user.id, channelId, false);
    if (access.error) return access.error;
    await env.STICKORE_DB.prepare(
      `INSERT INTO read_cursors (user_id, scope_type, scope_id, last_read_at) VALUES (?, 'channel', ?, ?)
       ON CONFLICT(user_id, scope_type, scope_id) DO UPDATE SET last_read_at = excluded.last_read_at`
    ).bind(user.id, channelId, now).run();
    return json({ ok: true });
  }

  return err("Invalid action.", 400);
}
