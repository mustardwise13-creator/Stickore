import {
  json, err, checkOriginCsrf, getAuthUser, isOwnerEmail,
  hasActiveMembershipD1, todayIstKey, FREE_DAILY_CREDITS, MEMBER_DAILY_CREDITS,
} from "../_lib/security.js";

export async function onRequestGet({ request, env }) {
  const user = await getAuthUser(request, env);
  if (!user) return err("Authentication required.", 401);

  const isOwner = await isOwnerEmail(user.email, env);
  if (!env.STICKORE_DB || user.legacy) {
    return json({ ok: true, isOwner, user: { id: user.id, username: user.username, email: user.email, phone: user.phone, verified: true } });
  }

  const profile = await env.STICKORE_DB.prepare("SELECT * FROM user_profiles WHERE user_id = ?").bind(user.id).first();
  const hasMember = await hasActiveMembershipD1(env, user.id);
  const dateKey = todayIstKey();
  const creditRow = await env.STICKORE_DB.prepare("SELECT used_credits FROM daily_credits WHERE user_id = ? AND date_key = ?").bind(user.id, dateKey).first();
  const limit = hasMember ? MEMBER_DAILY_CREDITS : FREE_DAILY_CREDITS;
  const used = Number(creditRow?.used_credits) || 0;
  const unreadNotifs = await env.STICKORE_DB.prepare("SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND read_at IS NULL").bind(user.id).first();

  return json({
    ok: true,
    isOwner,
    hasActiveMembership: hasMember,
    dailyCredits: { date: dateKey, used, limit, remaining: Math.max(0, limit - used) },
    unreadNotifications: Number(unreadNotifs?.cnt) || 0,
    user: {
      id: user.id,
      username: user.username,
      email: user.email || "",
      phone: user.phone || "",
      verified: Boolean(user.is_verified),
      isCreatorPro: Boolean(user.is_creator_pro),
      spendableCrowns: Number(user.spendable_crowns) || 0,
      earnedCrowns: Number(user.earned_crowns) || 0,
      pendingPayoutCrowns: Number(user.pending_payout_crowns) || 0,
      salesCount: Number(user.sales_count) || 0,
      taxPaidTotal: Number(user.tax_paid_total) || 0,
      displayName: profile?.display_name || user.username,
      bio: profile?.bio || "",
      personaRoles: JSON.parse(profile?.persona_roles_json || "[]"),
      guildTags: JSON.parse(profile?.guild_tags_json || "[]"),
      expLevel: profile?.exp_level || "beginner",
      hand: profile?.hand_data_json ? JSON.parse(profile.hand_data_json) : null,
      profileCompleted: Boolean(profile?.profile_completed),
    },
  });
}

export async function onRequestPost({ request, env }) {
  if (!checkOriginCsrf(request, env)) return err("Cross-site request blocked.", 403);
  const user = await getAuthUser(request, env);
  if (!user || !env.STICKORE_DB || user.legacy) return err("Authentication required.", 401);

  let body;
  try { body = await request.json(); } catch { return err("Invalid JSON", 400); }

  const displayName = String(body?.displayName || user.username).trim().slice(0, 60);
  const bio = String(body?.bio || "").trim().slice(0, 140);
  const personaRoles = Array.isArray(body?.personaRoles) ? body.personaRoles.slice(0, 12) : [];
  const guildTags = Array.isArray(body?.guildTags) ? body.guildTags.slice(0, 10) : [];
  const expLevel = ["beginner", "intermediate", "pro"].includes(body?.expLevel) ? body.expLevel : "beginner";
  const handJson = body?.hand ? JSON.stringify(body.hand) : null;

  await env.STICKORE_DB.prepare(
    `INSERT INTO user_profiles (user_id, display_name, bio, persona_roles_json, guild_tags_json, exp_level, hand_data_json, profile_completed, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       display_name = excluded.display_name,
       bio = excluded.bio,
       persona_roles_json = excluded.persona_roles_json,
       guild_tags_json = excluded.guild_tags_json,
       exp_level = excluded.exp_level,
       hand_data_json = COALESCE(excluded.hand_data_json, user_profiles.hand_data_json),
       profile_completed = 1,
       updated_at = excluded.updated_at`
  ).bind(user.id, displayName, bio, JSON.stringify(personaRoles), JSON.stringify(guildTags), expLevel, handJson, Date.now()).run();

  return json({ ok: true });
}
