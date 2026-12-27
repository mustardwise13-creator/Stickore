import {
  json, err, randomHex, randomCode, checkOriginCsrf, checkRateLimit,
  getAuthUser, writeAuditLog,
} from "../_lib/security.js";

const DEFAULT_CHANNELS = [
  { slug: "campfire",     desc: "Guild chat & introductions.",          pos: 0 },
  { slug: "brain-dump",   desc: "Fast notes, ideas & screenshots.",     pos: 1 },
  { slug: "wip-critique", desc: "Share work-in-progress for feedback.", pos: 2 },
  { slug: "collabs",      desc: "Find teammates across guilds.",        pos: 3 },
  { slug: "drops",        desc: "Finished work & launches.",            pos: 4 },
  { slug: "bounties",     desc: "Task bounties & Crown awards.",        pos: 5 },
];

export async function onRequestGet({ request, env }) {
  const user = await getAuthUser(request, env);
  if (!user || user.legacy) return err("Authentication required.", 401);
  if (!env.STICKORE_DB) return err("STICKORE_DB not bound.", 501);

  const url = new URL(request.url);
  const serverId = url.searchParams.get("serverId");

  if (serverId) {
    const srv = await env.STICKORE_DB.prepare(
      `SELECT s.id, s.name, s.icon, s.guild_id, s.owner_id, s.description, s.sale_type, s.price_crowns, s.boosts, s.created_at,
              u.username AS owner_name,
              (SELECT COUNT(*) FROM server_members sm WHERE sm.server_id = s.id) AS member_count,
              (SELECT role FROM server_members sm2 WHERE sm2.server_id = s.id AND sm2.user_id = ?) AS my_role
       FROM servers s JOIN users u ON u.id = s.owner_id WHERE s.id = ?`
    ).bind(user.id, serverId).first();
    if (!srv) return err("Server not found.", 404);

    const members = srv.my_role
      ? (await env.STICKORE_DB.prepare(
          `SELECT u.id, u.username, sm.role, sm.joined_at, p.exp_level, p.bio
           FROM server_members sm JOIN users u ON u.id = sm.user_id
           LEFT JOIN user_profiles p ON p.user_id = u.id
           WHERE sm.server_id = ? ORDER BY sm.joined_at ASC LIMIT 200`
        ).bind(serverId).all()).results
      : [];

    const invites = ["owner", "admin"].includes(srv.my_role)
      ? (await env.STICKORE_DB.prepare(
          "SELECT code, max_uses, uses, expires_at, revoked_at, created_at FROM server_invites WHERE server_id = ? ORDER BY created_at DESC LIMIT 20"
        ).bind(serverId).all()).results
      : [];

    return json({ ok: true, server: srv, members, invites });
  }

  const guild = url.searchParams.get("guild") || "";
  const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get("limit") || "30", 10)));
  const rows = guild
    ? await env.STICKORE_DB.prepare(
        `SELECT s.id, s.name, s.icon, s.guild_id, s.description, s.sale_type, s.price_crowns, s.boosts,
                u.username AS owner_name,
                (SELECT COUNT(*) FROM server_members sm WHERE sm.server_id = s.id) AS member_count,
                (SELECT role FROM server_members sm2 WHERE sm2.server_id = s.id AND sm2.user_id = ?) AS my_role
         FROM servers s JOIN users u ON u.id = s.owner_id
         WHERE s.guild_id = ? ORDER BY s.boosts DESC, s.created_at DESC LIMIT ?`
      ).bind(user.id, guild, limit).all()
    : await env.STICKORE_DB.prepare(
        `SELECT s.id, s.name, s.icon, s.guild_id, s.description, s.sale_type, s.price_crowns, s.boosts,
                u.username AS owner_name,
                (SELECT COUNT(*) FROM server_members sm WHERE sm.server_id = s.id) AS member_count,
                (SELECT role FROM server_members sm2 WHERE sm2.server_id = s.id AND sm2.user_id = ?) AS my_role
         FROM servers s JOIN users u ON u.id = s.owner_id
         ORDER BY (my_role IS NOT NULL) DESC, s.boosts DESC, s.created_at DESC LIMIT ?`
      ).bind(user.id, limit).all();

  return json({ ok: true, servers: rows.results || [] });
}

export async function onRequestPost({ request, env }) {
  if (!checkOriginCsrf(request, env)) return err("Cross-site request blocked.", 403);
  const user = await getAuthUser(request, env);
  if (!user || user.legacy) return err("Authentication required.", 401);
  if (!env.STICKORE_DB) return err("STICKORE_DB not bound.", 501);

  let body;
  try { body = await request.json(); } catch { return err("Invalid JSON", 400); }

  const action = String(body?.action || "create");
  const now = Date.now();

  if (action === "create") {
    const lim = await checkRateLimit(env, `srv_create:${user.id}`, 5, 60 * 60 * 1000);
    if (!lim.allowed) return err("Server creation limit reached. Try later.", 429);

    const name = String(body?.name || "").trim().slice(0, 60);
    const guildId = String(body?.guildId || "web").trim().slice(0, 24);
    const icon = String(body?.icon || "shield").trim().slice(0, 20);
    const desc = String(body?.description || "").trim().slice(0, 200);
    if (name.length < 2) return err("Server name must be at least 2 characters.", 400);

    const srvId = `srv_${randomHex(8)}`;
    const stmts = [
      env.STICKORE_DB.prepare(
        "INSERT INTO servers (id, name, icon, guild_id, owner_id, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      ).bind(srvId, name, icon, guildId, user.id, desc, now, now),
      env.STICKORE_DB.prepare(
        "INSERT INTO server_members (server_id, user_id, role, joined_at) VALUES (?, ?, 'owner', ?)"
      ).bind(srvId, user.id, now),
    ];
    for (const ch of DEFAULT_CHANNELS) {
      stmts.push(
        env.STICKORE_DB.prepare(
          "INSERT INTO channels (id, server_id, slug, description, is_private, position, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)"
        ).bind(`ch_${randomHex(8)}`, srvId, ch.slug, ch.desc, ch.pos, now)
      );
    }
    await env.STICKORE_DB.batch(stmts);
    await writeAuditLog(env, user.id, "server.create", srvId, name);
    return json({ ok: true, serverId: srvId });
  }

  if (action === "edit") {
    const serverId = String(body?.serverId || "");
    const mem = await env.STICKORE_DB.prepare("SELECT role FROM server_members WHERE server_id = ? AND user_id = ?").bind(serverId, user.id).first();
    if (!mem || !["owner", "admin"].includes(mem.role)) return err("Only owner/admin can edit server info.", 403);
    const name = String(body?.name || "").trim().slice(0, 60);
    const desc = String(body?.description || "").trim().slice(0, 200);
    if (name.length < 2) return err("Invalid server name.", 400);
    await env.STICKORE_DB.prepare("UPDATE servers SET name = ?, description = ?, updated_at = ? WHERE id = ?").bind(name, desc, now, serverId).run();
    return json({ ok: true });
  }

  if (action === "join") {
    const serverId = String(body?.serverId || "");
    const inviteCode = String(body?.inviteCode || "").trim().toUpperCase();
    let targetId = serverId;

    if (inviteCode) {
      const inv = await env.STICKORE_DB.prepare("SELECT * FROM server_invites WHERE code = ? AND revoked_at IS NULL").bind(inviteCode).first();
      if (!inv) return err("Invalid or revoked invite.", 404);
      if (inv.expires_at && now > inv.expires_at) return err("Invite expired.", 400);
      if (inv.max_uses > 0 && inv.uses >= inv.max_uses) return err("Invite max uses reached.", 409);
      targetId = inv.server_id;
      await env.STICKORE_DB.prepare("UPDATE server_invites SET uses = uses + 1 WHERE code = ?").bind(inviteCode).run();
    } else {
      const srv = await env.STICKORE_DB.prepare("SELECT sale_type FROM servers WHERE id = ?").bind(targetId).first();
      if (!srv) return err("Server not found.", 404);
      if (srv.sale_type !== "free") return err("Invite or pass required to join this server.", 403);
    }

    await env.STICKORE_DB.prepare(
      "INSERT OR IGNORE INTO server_members (server_id, user_id, role, joined_at) VALUES (?, ?, 'member', ?)"
    ).bind(targetId, user.id, now).run();
    return json({ ok: true, serverId: targetId });
  }

  if (action === "leave") {
    const serverId = String(body?.serverId || "");
    const srv = await env.STICKORE_DB.prepare("SELECT owner_id FROM servers WHERE id = ?").bind(serverId).first();
    if (!srv) return err("Server not found.", 404);
    if (srv.owner_id === user.id) return err("Server owner cannot leave without transferring ownership.", 400);
    await env.STICKORE_DB.prepare("DELETE FROM server_members WHERE server_id = ? AND user_id = ?").bind(serverId, user.id).run();
    return json({ ok: true });
  }

  if (action === "createInvite") {
    const serverId = String(body?.serverId || "");
    const mem = await env.STICKORE_DB.prepare("SELECT role FROM server_members WHERE server_id = ? AND user_id = ?").bind(serverId, user.id).first();
    if (!mem || !["owner", "admin", "moderator"].includes(mem.role)) return err("Insufficient permissions.", 403);
    const maxUses = Math.max(0, Math.min(500, parseInt(body?.maxUses || "0", 10)));
    const hrs = Math.max(0, Math.min(720, parseInt(body?.expiresHours || "168", 10)));
    const code = randomCode(8);
    await env.STICKORE_DB.prepare(
      "INSERT INTO server_invites (code, server_id, created_by, max_uses, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(code, serverId, user.id, maxUses, hrs > 0 ? now + hrs * 3600 * 1000 : null, now).run();
    return json({ ok: true, code });
  }

  if (action === "revokeInvite") {
    const code = String(body?.code || "").trim().toUpperCase();
    const inv = await env.STICKORE_DB.prepare("SELECT server_id FROM server_invites WHERE code = ?").bind(code).first();
    if (!inv) return err("Invite not found.", 404);
    const mem = await env.STICKORE_DB.prepare("SELECT role FROM server_members WHERE server_id = ? AND user_id = ?").bind(inv.server_id, user.id).first();
    if (!mem || !["owner", "admin"].includes(mem.role)) return err("Insufficient permissions.", 403);
    await env.STICKORE_DB.prepare("UPDATE server_invites SET revoked_at = ? WHERE code = ?").bind(now, code).run();
    return json({ ok: true });
  }

  if (action === "setRole") {
    const serverId = String(body?.serverId || ""), targetUserId = String(body?.userId || "");
    const role = ["admin", "moderator", "booster", "member"].includes(body?.role) ? body.role : "member";
    const srv = await env.STICKORE_DB.prepare("SELECT owner_id FROM servers WHERE id = ?").bind(serverId).first();
    if (!srv || srv.owner_id !== user.id) return err("Only server owner can change roles.", 403);
    if (targetUserId === user.id) return err("Cannot change owner role.", 400);
    await env.STICKORE_DB.prepare("UPDATE server_members SET role = ? WHERE server_id = ? AND user_id = ?").bind(role, serverId, targetUserId).run();
    await writeAuditLog(env, user.id, "server.set_role", serverId, `${targetUserId}:${role}`);
    return json({ ok: true });
  }

  return err("Invalid action.", 400);
}
