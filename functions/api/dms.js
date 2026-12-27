import {
  json, err, randomHex, checkOriginCsrf, checkRateLimit,
  getAuthUser, createNotification,
} from "../_lib/security.js";

async function broadcastDm(env, threadId, event) {
  if (!env.REALTIME_SERVICE || !env.REALTIME_INTERNAL_SECRET) return;
  try {
    await env.REALTIME_SERVICE.fetch(`https://internal/broadcast?room=${encodeURIComponent(`dm:${threadId}`)}`, {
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
  const threadId = url.searchParams.get("threadId") || "";

  if (threadId) {
    const t = await env.STICKORE_DB.prepare("SELECT * FROM dm_threads WHERE id = ?").bind(threadId).first();
    if (!t || (t.user_a !== user.id && t.user_b !== user.id)) return err("Forbidden.", 403);
    const before = Number(url.searchParams.get("before") || 0);
    const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get("limit") || "50", 10)));
    const res = await env.STICKORE_DB.prepare(
      `SELECT d.id, d.sender_id, u.username AS sender_name, d.body, d.edited_at, d.created_at
       FROM dm_messages d JOIN users u ON u.id = d.sender_id
       WHERE d.thread_id = ? AND d.deleted_at IS NULL AND (? = 0 OR d.created_at < ?)
       ORDER BY d.created_at DESC LIMIT ?`
    ).bind(threadId, before, before, limit).all();
    const msgs = res.results || [];
    return json({ ok: true, messages: msgs, nextCursor: msgs.length === limit ? msgs[msgs.length - 1].created_at : null });
  }

  const threads = await env.STICKORE_DB.prepare(
    `SELECT t.id, t.last_message_at,
            CASE WHEN t.user_a = ? THEN ub.username ELSE ua.username END AS peer_username,
            CASE WHEN t.user_a = ? THEN t.user_b ELSE t.user_a END AS peer_id,
            (SELECT COUNT(*) FROM dm_messages dm
             LEFT JOIN read_cursors rc ON rc.user_id = ? AND rc.scope_type = 'dm' AND rc.scope_id = t.id
             WHERE dm.thread_id = t.id AND dm.deleted_at IS NULL AND dm.sender_id != ?
               AND dm.created_at > COALESCE(rc.last_read_at, 0)) AS unread_count
     FROM dm_threads t
     JOIN users ua ON ua.id = t.user_a
     JOIN users ub ON ub.id = t.user_b
     WHERE t.user_a = ? OR t.user_b = ?
     ORDER BY t.last_message_at DESC LIMIT 50`
  ).bind(user.id, user.id, user.id, user.id, user.id, user.id).all();

  return json({ ok: true, threads: threads.results || [] });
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

  if (action === "start") {
    const peerUsername = String(body?.peerUsername || "").trim().toLowerCase();
    const peer = await env.STICKORE_DB.prepare("SELECT id, username FROM users WHERE username = ?").bind(peerUsername).first();
    if (!peer || peer.id === user.id) return err("User not found.", 404);
    const [ua, ub] = [user.id, peer.id].sort();
    let t = await env.STICKORE_DB.prepare("SELECT id FROM dm_threads WHERE user_a = ? AND user_b = ?").bind(ua, ub).first();
    if (!t) {
      const id = `dmt_${randomHex(8)}`;
      await env.STICKORE_DB.prepare("INSERT INTO dm_threads (id, user_a, user_b, last_message_at, created_at) VALUES (?, ?, ?, ?, ?)").bind(id, ua, ub, now, now).run();
      t = { id };
    }
    return json({ ok: true, threadId: t.id, peerUsername: peer.username });
  }

  if (action === "send") {
    const spam = await checkRateLimit(env, `dm:${user.id}`, 15, 10 * 1000);
    if (!spam.allowed) return err("Too many messages.", 429);

    const threadId = String(body?.threadId || ""), text = String(body?.body || "").trim().slice(0, 2000);
    if (!text) return err("Empty message.", 400);
    const t = await env.STICKORE_DB.prepare("SELECT * FROM dm_threads WHERE id = ?").bind(threadId).first();
    if (!t || (t.user_a !== user.id && t.user_b !== user.id)) return err("Forbidden.", 403);

    const id = `dmm_${randomHex(8)}`;
    await env.STICKORE_DB.batch([
      env.STICKORE_DB.prepare("INSERT INTO dm_messages (id, thread_id, sender_id, body, created_at) VALUES (?, ?, ?, ?, ?)").bind(id, threadId, user.id, text, now),
      env.STICKORE_DB.prepare("UPDATE dm_threads SET last_message_at = ? WHERE id = ?").bind(now, threadId),
      env.STICKORE_DB.prepare(
        `INSERT INTO read_cursors (user_id, scope_type, scope_id, last_read_at) VALUES (?, 'dm', ?, ?)
         ON CONFLICT(user_id, scope_type, scope_id) DO UPDATE SET last_read_at = excluded.last_read_at`
      ).bind(user.id, threadId, now),
    ]);

    const peerId = t.user_a === user.id ? t.user_b : t.user_a;
    await createNotification(env, peerId, "dm", `DM from @${user.username}`, text.slice(0, 100), "#servers");
    const msg = { id, thread_id: threadId, sender_id: user.id, sender_name: user.username, body: text, created_at: now };
    await broadcastDm(env, threadId, { type: "dm:new", message: msg });
    return json({ ok: true, message: msg });
  }

  if (action === "markRead") {
    const threadId = String(body?.threadId || "");
    const t = await env.STICKORE_DB.prepare("SELECT user_a, user_b FROM dm_threads WHERE id = ?").bind(threadId).first();
    if (!t || (t.user_a !== user.id && t.user_b !== user.id)) return err("Forbidden.", 403);
    await env.STICKORE_DB.prepare(
      `INSERT INTO read_cursors (user_id, scope_type, scope_id, last_read_at) VALUES (?, 'dm', ?, ?)
       ON CONFLICT(user_id, scope_type, scope_id) DO UPDATE SET last_read_at = excluded.last_read_at`
    ).bind(user.id, threadId, now).run();
    return json({ ok: true });
  }

  return err("Invalid action.", 400);
}
