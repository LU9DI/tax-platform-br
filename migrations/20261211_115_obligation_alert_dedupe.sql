-- specs/015-automacao-total: deduplicated automatic obligation alerts.
-- user_notifications is created by 999_platform_foundation.sql, which sorts
-- AFTER dated migrations, so create it here too (identical shape) to keep
-- fresh-database migration order safe. Both statements are idempotent.
CREATE TABLE IF NOT EXISTS user_notifications (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  type text NOT NULL DEFAULT 'system',
  title text NOT NULL,
  body text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE user_notifications
  ADD COLUMN IF NOT EXISTS dedupe_key text;

-- One automatic alert per (user, dedupe_key); manual notifications keep
-- dedupe_key NULL and are unaffected.
CREATE UNIQUE INDEX IF NOT EXISTS uq_user_notifications_user_dedupe
  ON user_notifications(user_id, dedupe_key)
  WHERE dedupe_key IS NOT NULL;
