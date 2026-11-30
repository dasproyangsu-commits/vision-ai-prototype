/*
# Add private authentication activity tracking

1. Purpose
   Records the account's sign-up, sign-in, and sign-out activity so the
   application can show a recent account access history.

2. New table
- `auth_activity`
- `id` uuid primary key
- `user_id` uuid owner, defaults to the currently authenticated user
- `event_type` text limited to signup, signin, and signout
- `user_agent` text with the browser/device identifier supplied by the app
- `created_at` timestamptz timestamp of the activity

3. Security
- Row Level Security is enabled.
- Authenticated users can only read their own activity.
- Authenticated users can insert activity for their own session.
- Update and delete privileges are not granted, keeping the history append-only.
- The user ownership column is database-derived by default and checked by RLS.
*/

CREATE TABLE IF NOT EXISTS auth_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('signup', 'signin', 'signout')),
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS auth_activity_user_created_idx
  ON auth_activity (user_id, created_at DESC);

ALTER TABLE auth_activity ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON auth_activity TO authenticated;

DROP POLICY IF EXISTS "Users can read own auth activity" ON auth_activity;
CREATE POLICY "Users can read own auth activity" ON auth_activity FOR SELECT
  TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can record own auth activity" ON auth_activity;
CREATE POLICY "Users can record own auth activity" ON auth_activity FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
