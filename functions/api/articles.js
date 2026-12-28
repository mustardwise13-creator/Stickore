import {
  json, err, randomHex, sha256Hex, checkOriginCsrf, getAuthUser,
  consumeDailyCreditsD1, awardHonor, createNotification, defaultRetentionDates,
} from "../_lib/security.js";

export async function onRequestGet({ request, env }) {
  const user = await getAuthUser(request, env);
  if (!env.STICKORE_DB) return err("STICKORE_DB not bound.", 501);

  const url = new URL(request.url);
  const guild = url.searchParams.get("guild") || "all";
  const access = url.searchParams.get("access") || "all";
  const q = (url.searchParams.get("q") || "").trim().toLowerCase();

  let sql = `
    SELECT a.id, a.author_id, u.username AS author, a.journal, a.title, a.topic, a.guild_id,
           a.access_type, a.price_crowns, a.preview_pct, a.guild_only, a.body, a.likes_count,
           a.visibility, a.sha256_hash, a.kept_at, a.expires_at, a.created_at
    FROM articles a
    JOIN users u ON u.id = a.author_id
    WHERE a.archived_at IS NULL AND (a.visibility = 'public' OR a.author_id = ?)
  `;
  const binds = [user?.id || ""];
  if (guild !== "all") { sql += " AND a.guild_id = ?"; binds.push(guild); }
  if (access !== "all") { sql += " AND a.access_type = ?"; binds.push(access); }
  sql += " ORDER BY a.created_at DESC LIMIT 60";

  const rows = await env.STICKORE_DB.prepare(sql).bind(...binds).all();
  let list = rows.results || [];
  if (q) {
    list = list.filter((a) =>
      a.title.toLowerCase().includes(q) || a.journal.toLowerCase().includes(q) || a.author.toLowerCase().includes(q)
    );
  }

  let likedSet = new Set();
  if (user && !user.legacy && list.length) {
    const likes = await env.STICKORE_DB.prepare(
      "SELECT article_id FROM article_likes WHERE user_id = ?"
    ).bind(user.id).all();
    likedSet = new Set((likes.results || []).map((r) => r.article_id));
  }

  const out = list.map((a) => {
    const isAuthor = Boolean(user && a.author_id === user.id);
    const isFree = a.access_type === "free";
    const pct = Math.min(1, Math.max(0, Number(a.preview_pct) || 0.3));
    const previewChars = Math.max(60, Math.floor(a.body.length * pct));
    const unlocked = isAuthor || isFree;
    return {
      id: a.id,
      authorId: a.author_id,
      author: a.author,
      journal: a.journal,
      title: a.title,
      topic: a.topic,
      guild: a.guild_id,
      access: a.access_type,
      price: a.price_crowns,
      previewPct: a.preview_pct,
      guildOnly: Boolean(a.guild_only),
      visibility: a.visibility,
      sha256Hash: a.sha256_hash,
      likes: a.likes_count,
      likedByMe: likedSet.has(a.id),
      body: unlocked ? a.body : a.body.slice(0, previewChars),
      locked: !unlocked,
      keptAt: a.kept_at,
      expiresAt: a.expires_at,
      createdAt: a.created_at,
    };
  });

  return json({ ok: true, articles: out });
}

export async function onRequestPost({ request, env }) {
  if (!checkOriginCsrf(request, env)) return err("Cross-site request blocked.", 403);
  const user = await getAuthUser(request, env);
  if (!user || user.legacy) return err("Authentication required.", 401);
  if (!env.STICKORE_DB) return err("STICKORE_DB not bound.", 501);

  let body;
  try { body = await request.json(); } catch { return err("Invalid JSON", 400); }

  const action = String(body?.action || "");
  const now = Date.now();

  if (action === "publish") {
    const journal = String(body?.journal || "").trim().slice(0, 60);
    const title = String(body?.title || "").trim().slice(0, 120);
    const topic = String(body?.topic || "Journal").trim().slice(0, 40);
    const guildId = String(body?.guild || "writers").trim().slice(0, 30);
    const accessType = ["free", "paid", "sub-only"].includes(body?.access) ? body.access : "free";
    const price = accessType === "paid" ? Math.min(300, Math.max(1, parseInt(body?.price || "12", 10))) : 0;
    const previewPct = Math.min(1, Math.max(0, Number(body?.previewPct ?? 0.3)));
    const guildOnly = body?.guildOnly ? 1 : 0;
    const visibility = ["public", "restricted", "private"].includes(body?.visibility) ? body.visibility : "public";
    const ownershipDeclared = Boolean(body?.ownershipDeclared);
    const articleBody = String(body?.body || "").trim().slice(0, 30000);

    if (!journal || !title || articleBody.length < 10) {
      return err("Journal, title, and at least 10 characters of content are required.", 400);
    }
    if (!ownershipDeclared) {
      return err("You must confirm the Creator Ownership Declaration before publishing.", 400);
    }

    const cred = await consumeDailyCreditsD1(env, user.id, 1);
    if (!cred.ok) return err("Daily credit limit reached. Try again tomorrow or get a Pass.", 429);

    const artId = `art_${randomHex(8)}`;
    const workId = `wrk_${randomHex(8)}`;
    const verId = `ver_${randomHex(8)}`;
    const contentHash = await sha256Hex(`${title}\n${articleBody}`);
    const { expiresAt, recoveryPurgeAt } = defaultRetentionDates(now);

    await env.STICKORE_DB.batch([
      env.STICKORE_DB.prepare(
        `INSERT INTO articles (id, author_id, journal, title, topic, guild_id, access_type, price_crowns, preview_pct, guild_only, body, likes_count, visibility, ownership_declared_at, sha256_hash, current_version_id, expires_at, recovery_purge_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(artId, user.id, journal, title, topic, guildId, accessType, price, previewPct, guildOnly, articleBody, visibility, now, contentHash, verId, expiresAt, recoveryPurgeAt, now),
      env.STICKORE_DB.prepare(
        `INSERT INTO protected_works (id, creator_id, source_type, source_id, title, description, visibility, sha256_hash, current_version_id, ownership_declared_at, patent_warning_ack_at, created_at, updated_at)
         VALUES (?, ?, 'article', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(workId, user.id, artId, title, journal, visibility, contentHash, verId, now, visibility === "public" ? now : null, now, now),
      env.STICKORE_DB.prepare(
        `INSERT INTO work_versions (id, work_id, version_number, edited_by, change_note, sha256_hash, snapshot_meta_json, created_at)
         VALUES (?, ?, 1, ?, 'Initial article publication', ?, ?, ?)`
      ).bind(verId, workId, user.id, contentHash, JSON.stringify({ title, journal, accessType, bodyPreview: articleBody.slice(0, 500) }), now),
    ]);

    await awardHonor(env, user.id, "interaction", 5, "article_pub", artId);
    return json({ ok: true, articleId: artId, workId, sha256Hash: contentHash, remainingCredits: cred.remaining });
  }

  /* Server-enforced 1-like-per-user toggle */
  if (action === "toggleLike") {
    const articleId = String(body?.articleId || "").trim();
    if (!articleId) return err("Missing articleId.", 400);

    const art = await env.STICKORE_DB.prepare("SELECT id, author_id, title FROM articles WHERE id = ?").bind(articleId).first();
    if (!art) return err("Article not found.", 404);

    const existing = await env.STICKORE_DB.prepare(
      "SELECT 1 FROM article_likes WHERE article_id = ? AND user_id = ?"
    ).bind(articleId, user.id).first();

    let likedByMe;
    if (existing) {
      await env.STICKORE_DB.batch([
        env.STICKORE_DB.prepare("DELETE FROM article_likes WHERE article_id = ? AND user_id = ?").bind(articleId, user.id),
        env.STICKORE_DB.prepare("UPDATE articles SET likes_count = MAX(0, likes_count - 1) WHERE id = ?").bind(articleId),
      ]);
      likedByMe = false;
    } else {
      await env.STICKORE_DB.batch([
        env.STICKORE_DB.prepare("INSERT INTO article_likes (article_id, user_id, created_at) VALUES (?, ?, ?)").bind(articleId, user.id, now),
        env.STICKORE_DB.prepare("UPDATE articles SET likes_count = likes_count + 1 WHERE id = ?").bind(articleId),
      ]);
      likedByMe = true;
      if (art.author_id !== user.id) {
        await awardHonor(env, art.author_id, "interaction", 2, "article_like", `${articleId}:${user.id}`);
        await createNotification(env, art.author_id, "like", `@${user.username} liked "${art.title}"`, "", "#newsstand");
      }
    }

    const updated = await env.STICKORE_DB.prepare("SELECT likes_count FROM articles WHERE id = ?").bind(articleId).first();
    return json({ ok: true, likedByMe, count: Number(updated?.likes_count) || 0 });
  }

  return err("Invalid action.", 400);
}
