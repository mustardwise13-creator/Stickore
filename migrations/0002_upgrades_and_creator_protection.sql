-- Stickore Upgrade Migration 0002:
-- Creator Protection System, Certified Helpers, Friends/Homies Hub,
-- Decomytree Goals, Money Gather (Sandbox), Honor Score,
-- 7-Day Auto-Archive + Extended Recovery, Paid Listing Extensions,
-- and Student Idea Recommendations.

-- 1. Extend user_profiles for Persona Focus, Honor Score & Helper status
ALTER TABLE user_profiles ADD COLUMN persona_primary TEXT NOT NULL DEFAULT '';
ALTER TABLE user_profiles ADD COLUMN persona_focus TEXT NOT NULL DEFAULT 'all';
ALTER TABLE user_profiles ADD COLUMN honor_score INTEGER NOT NULL DEFAULT 0;
ALTER TABLE user_profiles ADD COLUMN is_certified_helper INTEGER NOT NULL DEFAULT 0;
ALTER TABLE user_profiles ADD COLUMN helper_certified_at INTEGER;

-- 2. Extend existing content tables for Creator Protection & 7-Day Lifecycle + Paid Extensions
ALTER TABLE products ADD COLUMN visibility TEXT NOT NULL DEFAULT 'public';
ALTER TABLE products ADD COLUMN watermark_enabled INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN ownership_declared_at INTEGER;
ALTER TABLE products ADD COLUMN patent_warning_ack_at INTEGER;
ALTER TABLE products ADD COLUMN current_version_id TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN owner_recommended INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN recommended_at INTEGER;
ALTER TABLE products ADD COLUMN recommended_rank INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN listing_expires_at INTEGER;
ALTER TABLE products ADD COLUMN extended_days INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN kept_at INTEGER;
ALTER TABLE products ADD COLUMN archived_at INTEGER;
ALTER TABLE products ADD COLUMN recovery_purge_at INTEGER;

ALTER TABLE product_files ADD COLUMN sha256_hash TEXT NOT NULL DEFAULT '';
ALTER TABLE product_files ADD COLUMN is_preview INTEGER NOT NULL DEFAULT 0;
ALTER TABLE product_files ADD COLUMN inline_data_b64 TEXT NOT NULL DEFAULT '';

ALTER TABLE articles ADD COLUMN visibility TEXT NOT NULL DEFAULT 'public';
ALTER TABLE articles ADD COLUMN ownership_declared_at INTEGER;
ALTER TABLE articles ADD COLUMN sha256_hash TEXT NOT NULL DEFAULT '';
ALTER TABLE articles ADD COLUMN current_version_id TEXT NOT NULL DEFAULT '';
ALTER TABLE articles ADD COLUMN kept_at INTEGER;
ALTER TABLE articles ADD COLUMN expires_at INTEGER;
ALTER TABLE articles ADD COLUMN archived_at INTEGER;
ALTER TABLE articles ADD COLUMN recovery_purge_at INTEGER;

ALTER TABLE circle_projects ADD COLUMN visibility TEXT NOT NULL DEFAULT 'restricted';
ALTER TABLE circle_projects ADD COLUMN sha256_hash TEXT NOT NULL DEFAULT '';
ALTER TABLE circle_projects ADD COLUMN kept_at INTEGER;
ALTER TABLE circle_projects ADD COLUMN expires_at INTEGER;
ALTER TABLE circle_projects ADD COLUMN archived_at INTEGER;
ALTER TABLE circle_projects ADD COLUMN recovery_purge_at INTEGER;

ALTER TABLE messages ADD COLUMN kept_at INTEGER;
ALTER TABLE messages ADD COLUMN expires_at INTEGER;
ALTER TABLE messages ADD COLUMN archived_at INTEGER;
ALTER TABLE messages ADD COLUMN recovery_purge_at INTEGER;

ALTER TABLE dm_messages ADD COLUMN kept_at INTEGER;
ALTER TABLE dm_messages ADD COLUMN expires_at INTEGER;
ALTER TABLE dm_messages ADD COLUMN archived_at INTEGER;
ALTER TABLE dm_messages ADD COLUMN recovery_purge_at INTEGER;

-- 3. D1-backed Circle Messages (with 7-day retention & Kept pin)
CREATE TABLE IF NOT EXISTS circle_messages (
  id TEXT PRIMARY KEY,
  circle_id TEXT NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  kept_at INTEGER,
  expires_at INTEGER,
  archived_at INTEGER,
  recovery_purge_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_circle_msgs_cir ON circle_messages(circle_id, created_at DESC);

-- 4. Creator Protection System
CREATE TABLE IF NOT EXISTS protected_works (
  id TEXT PRIMARY KEY,
  creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source_type TEXT NOT NULL CHECK (source_type IN ('product', 'project', 'article', 'design', 'upload')),
  source_id TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'restricted', 'private')),
  watermark_enabled INTEGER NOT NULL DEFAULT 0,
  original_r2_key TEXT NOT NULL DEFAULT '',
  preview_r2_key TEXT NOT NULL DEFAULT '',
  inline_payload_b64 TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  sha256_hash TEXT NOT NULL,
  current_version_id TEXT NOT NULL DEFAULT '',
  ownership_declared_at INTEGER NOT NULL,
  patent_warning_ack_at INTEGER,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'takedown', 'deleted')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pw_creator ON protected_works(creator_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pw_source ON protected_works(source_type, source_id);

CREATE TABLE IF NOT EXISTS work_versions (
  id TEXT PRIMARY KEY,
  work_id TEXT NOT NULL REFERENCES protected_works(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  edited_by TEXT NOT NULL REFERENCES users(id),
  change_note TEXT NOT NULL DEFAULT '',
  sha256_hash TEXT NOT NULL,
  r2_key TEXT NOT NULL DEFAULT '',
  inline_payload_b64 TEXT NOT NULL DEFAULT '',
  snapshot_meta_json TEXT NOT NULL DEFAULT '{}',
  restored_from_version_id TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_wv_work ON work_versions(work_id, version_number DESC);

CREATE TABLE IF NOT EXISTS work_access_grants (
  id TEXT PRIMARY KEY,
  work_id TEXT NOT NULL REFERENCES protected_works(id) ON DELETE CASCADE,
  grantee_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  granted_by TEXT NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL,
  UNIQUE(work_id, grantee_user_id)
);
CREATE INDEX IF NOT EXISTS idx_wag_grantee ON work_access_grants(grantee_user_id);

CREATE TABLE IF NOT EXISTS ip_reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL REFERENCES users(id),
  work_id TEXT REFERENCES protected_works(id) ON DELETE SET NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('product', 'article', 'work', 'project', 'user')),
  target_id TEXT NOT NULL,
  target_user_id TEXT REFERENCES users(id),
  reason TEXT NOT NULL CHECK (reason IN ('copying', 'repost', 'impersonation', 'commercial_misuse')),
  evidence_text TEXT NOT NULL,
  evidence_hash TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'under_review', 'action_taken', 'dismissed')),
  admin_action TEXT NOT NULL DEFAULT 'none' CHECK (admin_action IN ('none', 'warning', 'content_removed', 'account_restricted')),
  admin_notes TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT REFERENCES users(id),
  reviewed_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ip_reports_status ON ip_reports(status, created_at DESC);

-- 5. Paid Marketplace Listing Extensions (extend beyond 7-day default)
CREATE TABLE IF NOT EXISTS listing_extensions (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  seller_id TEXT NOT NULL REFERENCES users(id),
  days_added INTEGER NOT NULL CHECK (days_added > 0),
  crowns_paid INTEGER NOT NULL CHECK (crowns_paid >= 0),
  previous_expires_at INTEGER NOT NULL,
  new_expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_list_ext_prod ON listing_extensions(product_id, created_at DESC);

-- 6. Certified Helpers (Separate from Guilds)
CREATE TABLE IF NOT EXISTS helper_tests (
  id TEXT PRIMARY KEY,
  track TEXT NOT NULL,
  title TEXT NOT NULL,
  questions_json TEXT NOT NULL,
  pass_score INTEGER NOT NULL DEFAULT 70,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS helper_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'applicant' CHECK (status IN ('applicant', 'probation_free', 'certified', 'suspended')),
  track TEXT NOT NULL DEFAULT 'general',
  bio TEXT NOT NULL DEFAULT '',
  topics_json TEXT NOT NULL DEFAULT '[]',
  test_score INTEGER NOT NULL DEFAULT 0,
  test_passed_at INTEGER,
  free_ops_completed INTEGER NOT NULL DEFAULT 0,
  free_ops_qualified INTEGER NOT NULL DEFAULT 0,
  hourly_rate_crowns INTEGER NOT NULL DEFAULT 25 CHECK (hourly_rate_crowns >= 0),
  seven_day_rate_crowns INTEGER NOT NULL DEFAULT 120 CHECK (seven_day_rate_crowns >= 0),
  certified_at INTEGER,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS helper_sessions (
  id TEXT PRIMARY KEY,
  helper_id TEXT NOT NULL REFERENCES users(id),
  student_id TEXT NOT NULL REFERENCES users(id),
  mode TEXT NOT NULL CHECK (mode IN ('one_hour', 'seven_day')),
  topic TEXT NOT NULL,
  is_free_probation INTEGER NOT NULL DEFAULT 0,
  scheduled_start INTEGER NOT NULL,
  schedule_json TEXT NOT NULL DEFAULT '[]',
  price_crowns INTEGER NOT NULL DEFAULT 0 CHECK (price_crowns >= 0),
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'scheduled', 'completed', 'cancelled')),
  student_rating INTEGER CHECK (student_rating IS NULL OR (student_rating BETWEEN 0 AND 100)),
  rating_feedback TEXT NOT NULL DEFAULT '',
  completed_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_hs_helper ON helper_sessions(helper_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_hs_student ON helper_sessions(student_id, created_at DESC);

-- 7. Friends / Homies Hub, Sandbox Money Gather, Weekly Awardees & Decomytree Goals
CREATE TABLE IF NOT EXISTS friendships (
  id TEXT PRIMARY KEY,
  user_a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requester_id TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'blocked')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(user_a, user_b)
);
CREATE INDEX IF NOT EXISTS idx_friendships_a ON friendships(user_a, status);
CREATE INDEX IF NOT EXISTS idx_friendships_b ON friendships(user_b, status);

CREATE TABLE IF NOT EXISTS money_gather_pools (
  id TEXT PRIMARY KEY,
  creator_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  plan_type TEXT NOT NULL CHECK (plan_type IN ('student_help', 'partnership', 'startup_sandbox')),
  pitch TEXT NOT NULL,
  target_crowns INTEGER NOT NULL CHECK (target_crowns >= 10),
  pledged_crowns INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'funded', 'closed')),
  kept_at INTEGER,
  expires_at INTEGER,
  archived_at INTEGER,
  recovery_purge_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mg_pools ON money_gather_pools(status, created_at DESC);

CREATE TABLE IF NOT EXISTS money_gather_pledges (
  id TEXT PRIMARY KEY,
  pool_id TEXT NOT NULL REFERENCES money_gather_pools(id) ON DELETE CASCADE,
  backer_id TEXT NOT NULL REFERENCES users(id),
  amount_crowns INTEGER NOT NULL CHECK (amount_crowns >= 1),
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS weekly_awardees (
  id TEXT PRIMARY KEY,
  week_key TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('memes', 'projects', 'code', 'design', 'helper')),
  winner_user_id TEXT NOT NULL REFERENCES users(id),
  title TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  target_type TEXT NOT NULL DEFAULT '',
  target_id TEXT NOT NULL DEFAULT '',
  votes_count INTEGER NOT NULL DEFAULT 0,
  kept_at INTEGER,
  expires_at INTEGER,
  archived_at INTEGER,
  recovery_purge_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_awardees_week ON weekly_awardees(week_key, category);

CREATE TABLE IF NOT EXISTS goals_board (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  field TEXT NOT NULL DEFAULT 'general',
  message TEXT NOT NULL DEFAULT '',
  ornament_style TEXT NOT NULL DEFAULT 'crown',
  deadline_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'open_collab')),
  completed_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_goals_status ON goals_board(status, deadline_at ASC);

CREATE TABLE IF NOT EXISTS goal_comments (
  id TEXT PRIMARY KEY,
  goal_id TEXT NOT NULL REFERENCES goals_board(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS goal_collaborators (
  goal_id TEXT NOT NULL REFERENCES goals_board(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_note TEXT NOT NULL DEFAULT 'Collaborator',
  joined_at INTEGER NOT NULL,
  PRIMARY KEY (goal_id, user_id)
);

-- 8. Tamper-Proof Honor Score Ledger, Kept/Recovery Vault & Idea Recommendations
CREATE TABLE IF NOT EXISTS honor_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('interaction', 'friend_added', 'sale_completed', 'goal_completed', 'helper_session', 'helper_certified', 'review_given')),
  points INTEGER NOT NULL,
  ref_type TEXT NOT NULL DEFAULT '',
  ref_id TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_honor_user ON honor_events(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS kept_archive_items (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK (item_type IN ('chat', 'dm', 'circle_msg', 'listing', 'analytics', 'awardee')),
  item_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  snapshot_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'kept' CHECK (status IN ('kept', 'recoverable')),
  kept_at INTEGER,
  recovery_expires_at INTEGER,
  created_at INTEGER NOT NULL,
  UNIQUE(user_id, item_type, item_id)
);
CREATE INDEX IF NOT EXISTS idx_kept_user ON kept_archive_items(user_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS idea_recommendations (
  id TEXT PRIMARY KEY,
  sender_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  sender_username TEXT NOT NULL DEFAULT '',
  sender_email TEXT NOT NULL,
  title TEXT NOT NULL,
  pitch_letter TEXT NOT NULL,
  why_real TEXT NOT NULL,
  linked_product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'reviewed', 'recommended', 'declined')),
  owner_note TEXT NOT NULL DEFAULT '',
  featured_until INTEGER,
  reviewed_by TEXT REFERENCES users(id),
  reviewed_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_recs_status ON idea_recommendations(status, created_at DESC);
