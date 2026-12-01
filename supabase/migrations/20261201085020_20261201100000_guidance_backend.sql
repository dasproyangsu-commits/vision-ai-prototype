/*
# Connect guidance, sensor, and SOS delivery records

1. Purpose
   Adds durable records for live-guidance sessions, AI observations, Arduino
   ultrasonic readings, and SOS notification delivery attempts. These records
   are private to the signed-in user and allow the app to connect device
   features to a backend without putting secrets in the browser.

2. New tables
- `guidance_sessions`: one row per live-guidance run, with mode and start/end times.
- `guidance_observations`: AI or local observations attached to a guidance session.
- `sensor_readings`: left, centre, and right ultrasonic distances plus incoming-object alerts.
- `sos_notifications`: one delivery record per emergency contact for an SOS event,
  including queued, sent, failed, or provider-not-configured status.

3. Security
- Every table has RLS enabled.
- Authenticated users can only read and mutate their own rows.
- Ownership uses auth.uid() and database defaults, never a browser-supplied owner.
- SOS notification rows are readable by the owning user and writable by the
  authenticated SOS workflow; service_role is granted for server-side delivery.
- All four CRUD policies are defined separately on every table.
*/

CREATE TABLE IF NOT EXISTS guidance_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  mode text NOT NULL DEFAULT 'guidance' CHECK (mode IN ('guidance', 'walking')),
  device_label text,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz
);
CREATE INDEX IF NOT EXISTS guidance_sessions_user_started_idx ON guidance_sessions (user_id, started_at DESC);
ALTER TABLE guidance_sessions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON guidance_sessions TO authenticated;
DROP POLICY IF EXISTS "Users can read own guidance sessions" ON guidance_sessions;
CREATE POLICY "Users can read own guidance sessions" ON guidance_sessions FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can create own guidance sessions" ON guidance_sessions;
CREATE POLICY "Users can create own guidance sessions" ON guidance_sessions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own guidance sessions" ON guidance_sessions;
CREATE POLICY "Users can update own guidance sessions" ON guidance_sessions FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own guidance sessions" ON guidance_sessions;
CREATE POLICY "Users can delete own guidance sessions" ON guidance_sessions FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS guidance_observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES guidance_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  source text NOT NULL DEFAULT 'local' CHECK (source IN ('local', 'ai', 'known_object')),
  label text NOT NULL,
  description text,
  confidence numeric,
  distance_cm numeric,
  hazard boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS guidance_observations_session_created_idx ON guidance_observations (session_id, created_at DESC);
ALTER TABLE guidance_observations ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON guidance_observations TO authenticated;
DROP POLICY IF EXISTS "Users can read own guidance observations" ON guidance_observations;
CREATE POLICY "Users can read own guidance observations" ON guidance_observations FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can create own guidance observations" ON guidance_observations;
CREATE POLICY "Users can create own guidance observations" ON guidance_observations FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM guidance_sessions WHERE guidance_sessions.id = session_id AND guidance_sessions.user_id = auth.uid()));
DROP POLICY IF EXISTS "Users can update own guidance observations" ON guidance_observations;
CREATE POLICY "Users can update own guidance observations" ON guidance_observations FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own guidance observations" ON guidance_observations;
CREATE POLICY "Users can delete own guidance observations" ON guidance_observations FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS sensor_readings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid REFERENCES guidance_sessions(id) ON DELETE SET NULL,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  left_cm numeric NOT NULL CHECK (left_cm >= 0 AND left_cm <= 10000),
  center_cm numeric NOT NULL CHECK (center_cm >= 0 AND center_cm <= 10000),
  right_cm numeric NOT NULL CHECK (right_cm >= 0 AND right_cm <= 10000),
  incoming_alert boolean NOT NULL DEFAULT false,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sensor_readings_user_recorded_idx ON sensor_readings (user_id, recorded_at DESC);
ALTER TABLE sensor_readings ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON sensor_readings TO authenticated;
DROP POLICY IF EXISTS "Users can read own sensor readings" ON sensor_readings;
CREATE POLICY "Users can read own sensor readings" ON sensor_readings FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can create own sensor readings" ON sensor_readings;
CREATE POLICY "Users can create own sensor readings" ON sensor_readings FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update own sensor readings" ON sensor_readings;
CREATE POLICY "Users can update own sensor readings" ON sensor_readings FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own sensor readings" ON sensor_readings;
CREATE POLICY "Users can delete own sensor readings" ON sensor_readings FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS sos_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sos_event_id uuid NOT NULL REFERENCES sos_events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_email text NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed', 'provider_not_configured')),
  provider_message text,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sos_notifications_event_idx ON sos_notifications (sos_event_id, created_at DESC);
ALTER TABLE sos_notifications ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON sos_notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE ON sos_notifications TO service_role;
DROP POLICY IF EXISTS "Users can read own SOS notifications" ON sos_notifications;
CREATE POLICY "Users can read own SOS notifications" ON sos_notifications FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can create own SOS notifications" ON sos_notifications;
CREATE POLICY "Users can create own SOS notifications" ON sos_notifications FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM sos_events WHERE sos_events.id = sos_event_id AND sos_events.user_id = auth.uid()));
DROP POLICY IF EXISTS "Users can update own SOS notifications" ON sos_notifications;
CREATE POLICY "Users can update own SOS notifications" ON sos_notifications FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete own SOS notifications" ON sos_notifications;
CREATE POLICY "Users can delete own SOS notifications" ON sos_notifications FOR DELETE TO authenticated USING (auth.uid() = user_id);
