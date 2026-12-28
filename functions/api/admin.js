import {
  json, err, randomHex, checkOriginCsrf, getAuthUser, verifyOwnerToken,
  writeAuditLog, createNotification, isLivePaymentsEnabled,
  currentIstWeekKey, defaultRetentionDates,
} from "../_lib/security.js";

export async function onRequestGet({ request, env }) {
  const user = await getAuthUser(request, env);
  if (!user || user.legacy) return err("Authentication required.", 401);
  const ownerAuth = await verifyOwnerToken(request, user, env);
  if (!ownerAuth) return err("Owner Vault authentication required.", 403);
  if (!env.STICKORE_DB) return err("STICKORE_DB not bound.", 501);

  const [audits, payouts, ads, settings, products, ipReports, recommendations, awardees] = await Promise.all([
    env.STICKORE_DB.prepare(
      `SELECT a.id, a.actor_id, u.username AS actor_name, a.action, a.target, a.details, a.created_at
       FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id
       ORDER BY a.created_at DESC LIMIT 60`
    ).all(),
    env.STICKORE_DB.prepare(
      `SELECT p.*, u.username FROM payout_requests p JOIN users u ON u.id = p.user_id
       ORDER BY p.created_at DESC LIMIT 50`
    ).all(),
    env.STICKORE_DB.prepare(
      `SELECT a.*, u.username AS creator_name FROM ads a JOIN users u ON u.id = a.creator_id
       ORDER BY a.created_at DESC LIMIT 50`
    ).all(),
    env.STICKORE_DB.prepare("SELECT key, value_json, updated_at FROM platform_settings").all(),
    env.STICKORE_DB.prepare(
      `SELECT p.id, p.title, p.kind, p.price_crowns, p.remaining_copies, p.owner_marked, p.owner_recommended,
              p.recommended_rank, p.status, p.is_official, u.username AS seller_name
       FROM products p LEFT JOIN users u ON u.id = p.seller_id
       ORDER BY p.created_at DESC LIMIT 80`
    ).all(),
    env.STICKORE_DB.prepare(
      `SELECT r.*, ur.username AS reporter_name, ut.username AS target_username, pw.title AS work_title, pw.sha256_hash AS work_hash
       FROM ip_reports r
       JOIN users ur ON ur.id = r.reporter_id
       LEFT JOIN users ut ON ut.id = r.target_user_id
       LEFT JOIN protected_works pw ON pw.id = r.work_id
       ORDER BY CASE WHEN r.status IN ('open', 'under_review') THEN 0 ELSE 1 END, r.created_at DESC LIMIT 60`
    ).all(),
    env.STICKORE_DB.prepare(
      `SELECT * FROM idea_recommendations
       ORDER BY CASE WHEN status = 'submitted' THEN 0 ELSE 1 END, created_at DESC LIMIT 60`
    ).all(),
    env.STICKORE_DB.prepare(
      `SELECT w.*, u.username AS winner_name FROM weekly_awardees w
       JOIN users u ON u.id = w.winner_user_id
       ORDER BY w.created_at DESC LIMIT 30`
    ).all(),
  ]);

  const settingsMap = {};
  for (const s of settings.results || []) {
    try { settingsMap[s.key] = JSON.parse(s.value_json); } catch { settingsMap[s.key] = s.value_json; }
  }

  return json({
    ok: true,
    ownerRole: ownerAuth.role || "owner",
    livePaymentsEnabled: isLivePaymentsEnabled(env),
    auditLogs: audits.results || [],
    payoutRequests: payouts.results || [],
    ads: ads.results || [],
    settings: settingsMap,
    products: products.results || [],
    ipReports: ipReports.results || [],
    recommendations: recommendations.results || [],
    awardees: awardees.results || [],
  });
}

export async function onRequestPost({ request, env }) {
  if (!checkOriginCsrf(request, env)) return err("Cross-site request blocked.", 403);
  const user = await getAuthUser(request, env);
  if (!user || user.legacy) return err("Authentication required.", 401);
  const ownerAuth = await verifyOwnerToken(request, user, env);
  if (!ownerAuth) return err("Owner Vault authentication required.", 403);
  if (!env.STICKORE_DB) return err("STICKORE_DB not bound.", 501);

  let body;
  try { body = await request.json(); } catch { return err("Invalid JSON", 400); }

  const action = String(body?.action || "");
  const now = Date.now();

  if (action === "updateSettings") {
    const taxPercent = Math.min(90, Math.max(0, parseInt(body?.taxPercent ?? 30, 10)));
    const acc1Label = String(body?.acc1Label || "tax-vault").trim().slice(0, 60);
    const acc2Label = String(body?.acc2Label || "business-payout").trim().slice(0, 60);
    const value = JSON.stringify({ taxPercent, acc1Label, acc2Label, livePaymentsLocked: !isLivePaymentsEnabled(env) });

    await env.STICKORE_DB.prepare(
      `INSERT INTO platform_settings (key, value_json, updated_at) VALUES ('economy', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
    ).bind(value, now).run();
    await writeAuditLog(env, user.id, "admin.settings_update", "economy", value);
    return json({ ok: true });
  }

  if (action === "moderateAd") {
    const adId = String(body?.adId || "");
    const nextStatus = ["active", "paused", "removed"].includes(body?.status) ? body.status : "";
    if (!adId || !nextStatus) return err("Invalid ad moderation parameters.", 400);
    await env.STICKORE_DB.prepare("UPDATE ads SET status = ? WHERE id = ?").bind(nextStatus, adId).run();
    await writeAuditLog(env, user.id, "admin.ad_moderate", adId, nextStatus);
    return json({ ok: true });
  }

  if (action === "reviewPayout") {
    if (!isLivePaymentsEnabled(env)) {
      return err("Real-money payouts stay blocked until ENABLE_LIVE_PAYMENTS=true & guardian KYC pass.", 403);
    }
    const payoutId = String(body?.payoutId || "");
    const decision = ["approved", "paid", "rejected"].includes(body?.decision) ? body.decision : "";
    if (!payoutId || !decision) return err("Invalid payout decision.", 400);

    const pr = await env.STICKORE_DB.prepare("SELECT * FROM payout_requests WHERE id = ?").bind(payoutId).first();
    if (!pr || pr.status === "paid" || pr.status === "rejected") return err("Payout already finalized.", 400);

    const stmts = [
      env.STICKORE_DB.prepare("UPDATE payout_requests SET status = ?, reviewed_by = ?, updated_at = ? WHERE id = ?").bind(decision, user.id, now, payoutId),
    ];
    if (decision === "rejected") {
      stmts.push(
        env.STICKORE_DB.prepare(
          "UPDATE users SET pending_payout_crowns = MAX(0, pending_payout_crowns - ?), earned_crowns = earned_crowns + ? WHERE id = ?"
        ).bind(pr.crowns, pr.crowns, pr.user_id),
        env.STICKORE_DB.prepare(
          "INSERT INTO transactions_ledger (id, user_id, bucket, delta, reason, created_at) VALUES (?, ?, 'earned', ?, 'payout_rejected_refund', ?)"
        ).bind(`tx_${randomHex(8)}`, pr.user_id, pr.crowns, now)
      );
    } else if (decision === "paid") {
      stmts.push(
        env.STICKORE_DB.prepare(
          "UPDATE users SET pending_payout_crowns = MAX(0, pending_payout_crowns - ?) WHERE id = ?"
        ).bind(pr.crowns, pr.user_id)
      );
    }
    await env.STICKORE_DB.batch(stmts);
    await writeAuditLog(env, user.id, "admin.payout_review", payoutId, decision);
    await createNotification(env, pr.user_id, "payout", `Payout ${decision}`, `${pr.crowns} Crowns request marked ${decision}.`, "#wallet");
    return json({ ok: true });
  }

  if (action === "toggleOfficialMark") {
    const productId = String(body?.productId || "");
    const p = await env.STICKORE_DB.prepare("SELECT id, owner_marked FROM products WHERE id = ?").bind(productId).first();
    if (!p) return err("Product not found.", 404);
    const next = p.owner_marked ? 0 : 1;
    await env.STICKORE_DB.prepare("UPDATE products SET owner_marked = ?, updated_at = ? WHERE id = ?").bind(next, now, productId).run();
    await writeAuditLog(env, user.id, "admin.official_mark", productId, String(next));
    return json({ ok: true, ownerMarked: Boolean(next) });
  }

  if (action === "reviewIpReport") {
    const reportId = String(body?.reportId || "");
    const status = ["under_review", "action_taken", "dismissed"].includes(body?.status) ? body.status : "";
    const adminAction = ["none", "warning", "content_removed", "account_restricted"].includes(body?.adminAction) ? body.adminAction : "none";
    const adminNotes = String(body?.adminNotes || "").trim().slice(0, 500);
    if (!reportId || !status) return err("Invalid report review input.", 400);

    const rep = await env.STICKORE_DB.prepare("SELECT * FROM ip_reports WHERE id = ?").bind(reportId).first();
    if (!rep) return err("Report not found.", 404);

    const stmts = [
      env.STICKORE_DB.prepare(
        "UPDATE ip_reports SET status = ?, admin_action = ?, admin_notes = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?"
      ).bind(status, adminAction, adminNotes, user.id, now, reportId),
    ];

    if (adminAction === "content_removed") {
      if (rep.work_id) {
        stmts.push(env.STICKORE_DB.prepare("UPDATE protected_works SET status = 'takedown', visibility = 'private', updated_at = ? WHERE id = ?").bind(now, rep.work_id));
      }
      if (rep.target_type === "product" && rep.target_id) {
        stmts.push(env.STICKORE_DB.prepare("UPDATE products SET status = 'hidden', visibility = 'private', updated_at = ? WHERE id = ?").bind(now, rep.target_id));
      }
    }

    await env.STICKORE_DB.batch(stmts);
    await writeAuditLog(env, user.id, "admin.ip_report_review", reportId, `${status}:${adminAction}`);
    await createNotification(env, rep.reporter_id, "protection", "Creator Protection Report Updated", `Status: ${status} (${adminAction}).`, "#protection");
    if (rep.target_user_id && adminAction !== "none") {
      await createNotification(env, rep.target_user_id, "protection", `Moderation Notice: ${adminAction}`, adminNotes || "Action taken following Creator Protection review.", "#protection");
    }
    return json({ ok: true });
  }

  /* Promote Student Idea Recommendation Letter to Top of Marketplace (3-unit spotlight) */
  if (action === "reviewRecommendation") {
    const recId = String(body?.recId || "");
    const decision = ["recommended", "reviewed", "declined"].includes(body?.decision) ? body.decision : "";
    const ownerNote = String(body?.ownerNote || "").trim().slice(0, 300);
    const productId = String(body?.productId || "").trim();
    if (!recId || !decision) return err("Invalid recommendation review.", 400);

    const rec = await env.STICKORE_DB.prepare("SELECT * FROM idea_recommendations WHERE id = ?").bind(recId).first();
    if (!rec) return err("Recommendation letter not found.", 404);

    let linkedId = productId || rec.linked_product_id || "";
    const featuredUntil = now + 7 * 24 * 60 * 60 * 1000;

    if (decision === "recommended") {
      if (!linkedId) {
        // Create an automatic Marketplace Idea Spotlight listing if none was linked yet
        linkedId = `prd_${randomHex(8)}`;
        const { expiresAt, recoveryPurgeAt } = defaultRetentionDates(now);
        await env.STICKORE_DB.prepare(
          `INSERT INTO products (id, seller_id, is_official, kind, guild_id, title, description, price_crowns, visibility, owner_marked, owner_recommended, recommended_at, recommended_rank, listing_expires_at, recovery_purge_at, status, created_at, updated_at)
           VALUES (?, ?, 0, 'app', 'web', ?, ?, 0, 'public', 1, 1, ?, 100, ?, ?, 'active', ?, ?)`
        ).bind(linkedId, rec.sender_id || user.id, rec.title, rec.pitch_letter.slice(0, 400), now, expiresAt, recoveryPurgeAt, now, now).run();
      } else {
        await env.STICKORE_DB.prepare(
          "UPDATE products SET owner_recommended = 1, recommended_at = ?, recommended_rank = 100, owner_marked = 1, updated_at = ? WHERE id = ?"
        ).bind(now, now, linkedId).run();
      }
    }

    await env.STICKORE_DB.prepare(
      `UPDATE idea_recommendations
       SET status = ?, owner_note = ?, linked_product_id = ?, featured_until = ?, reviewed_by = ?, reviewed_at = ?
       WHERE id = ?`
    ).bind(decision, ownerNote, linkedId || null, decision === "recommended" ? featuredUntil : null, user.id, now, recId).run();

    await writeAuditLog(env, user.id, "admin.idea_recommendation", recId, decision);
    if (rec.sender_id) {
      await createNotification(
        env,
        rec.sender_id,
        "recommendation",
        decision === "recommended" ? "Your Idea Is Owner-Recommended!" : "Idea Letter Reviewed",
        decision === "recommended" ? `"${rec.title}" is now featured at the top of Marketplace!` : (ownerNote || `Status: ${decision}`),
        "#sellers"
      );
    }
    return json({ ok: true, linkedProductId: linkedId || null });
  }

  if (action === "setWeeklyAwardee") {
    const username = String(body?.username || "").trim().toLowerCase();
    const category = ["memes", "projects", "code", "design", "helper"].includes(body?.category) ? body.category : "memes";
    const title = String(body?.title || "").trim().slice(0, 80);
    const note = String(body?.note || "").trim().slice(0, 200);
    const winner = await env.STICKORE_DB.prepare("SELECT id, username FROM users WHERE username = ?").bind(username).first();
    if (!winner) return err("Winner user not found.", 404);

    const id = `awd_${randomHex(8)}`;
    const { expiresAt, recoveryPurgeAt } = defaultRetentionDates(now);
    await env.STICKORE_DB.prepare(
      `INSERT INTO weekly_awardees (id, week_key, category, winner_user_id, title, note, expires_at, recovery_purge_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, currentIstWeekKey(), category, winner.id, title || `Awardee of the Week (${category})`, note, expiresAt, recoveryPurgeAt, now).run();

    await writeAuditLog(env, user.id, "admin.awardee", id, `${category}:${winner.username}`);
    await createNotification(env, winner.id, "award", `Awardee of the Week (${category})!`, title || note, "#friends");
    return json({ ok: true, awardeeId: id });
  }

  return err("Invalid action.", 400);
}
