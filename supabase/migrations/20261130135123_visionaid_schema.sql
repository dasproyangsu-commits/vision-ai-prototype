/*
# VISIONAID-AI core schema

1. Purpose
   Multi-user assistive app for blind users. Requires sign-in (email/password).
   Stores known objects/people (with images), voice-assistant instructions,
   and SOS emergency events with live location.

2. New Tables
   - known_objects: images tagged with a name (people or objects) for future
     identification by the live guidance system.
     * id uuid PK
     * user_id uuid (owner, defaults to auth.uid())
     * tag_name text NOT NULL  (the label to speak when recognised)
     * category text NOT NULL DEFAULT 'object'  ('person' | 'object')
     * image_data text NOT NULL  (base64 data URL of the uploaded photo)
     * created_at timestamptz
   - voice_instructions: user-saved instructions the voice assistant remembers.
     * id uuid PK
     * user_id uuid (owner, defaults to auth.uid())
     * label text NOT NULL  (short title)
     * instruction text NOT NULL  (the full instruction text)
     * created_at timestamptz
   - sos_events: record of SOS triggers with the user's live location.
     * id uuid PK
     * user_id uuid (owner, defaults to auth.uid())
     * latitude double precision
     * longitude double precision
     * trigger_reason text  ('power' | 'jerk' | 'manual')
     * created_at timestamptz
   - emergency_contacts: parent/guardian email linked to the user for SOS alerts.
     * id uuid PK
     * user_id uuid (owner, defaults to auth.uid())
     * contact_email text NOT NULL  (parent email that shares the account family)
     * display_name text
     * created_at timestamptz

3. Security
   - Enable RLS on every table.
   - Grant CRUD to authenticated only (sign-in app).
   - Owner-scoped policies using auth.uid() = user_id on all four verbs.
   - user_id columns default to auth.uid() so inserts from the client succeed.
*/

CREATE TABLE IF NOT EXISTS known_objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  tag_name text NOT NULL,
  category text NOT NULL DEFAULT 'object',
  image_data text NOT NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE known_objects ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON known_objects TO authenticated;
DROP POLICY IF EXISTS "select_own_known_objects" ON known_objects;
CREATE POLICY "select_own_known_objects" ON known_objects FOR SELECT
  TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_known_objects" ON known_objects;
CREATE POLICY "insert_own_known_objects" ON known_objects FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_known_objects" ON known_objects;
CREATE POLICY "update_own_known_objects" ON known_objects FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_known_objects" ON known_objects;
CREATE POLICY "delete_own_known_objects" ON known_objects FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS voice_instructions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  label text NOT NULL,
  instruction text NOT NULL,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE voice_instructions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON voice_instructions TO authenticated;
DROP POLICY IF EXISTS "select_own_voice_instructions" ON voice_instructions;
CREATE POLICY "select_own_voice_instructions" ON voice_instructions FOR SELECT
  TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_voice_instructions" ON voice_instructions;
CREATE POLICY "insert_own_voice_instructions" ON voice_instructions FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_voice_instructions" ON voice_instructions;
CREATE POLICY "update_own_voice_instructions" ON voice_instructions FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_voice_instructions" ON voice_instructions;
CREATE POLICY "delete_own_voice_instructions" ON voice_instructions FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS sos_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  latitude double precision,
  longitude double precision,
  trigger_reason text,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE sos_events ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON sos_events TO authenticated;
DROP POLICY IF EXISTS "select_own_sos_events" ON sos_events;
CREATE POLICY "select_own_sos_events" ON sos_events FOR SELECT
  TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_sos_events" ON sos_events;
CREATE POLICY "insert_own_sos_events" ON sos_events FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_sos_events" ON sos_events;
CREATE POLICY "update_own_sos_events" ON sos_events FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_sos_events" ON sos_events;
CREATE POLICY "delete_own_sos_events" ON sos_events FOR DELETE
  TO authenticated USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS emergency_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_email text NOT NULL,
  display_name text,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE emergency_contacts ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON emergency_contacts TO authenticated;
DROP POLICY IF EXISTS "select_own_emergency_contacts" ON emergency_contacts;
CREATE POLICY "select_own_emergency_contacts" ON emergency_contacts FOR SELECT
  TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert_own_emergency_contacts" ON emergency_contacts;
CREATE POLICY "insert_own_emergency_contacts" ON emergency_contacts FOR INSERT
  TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update_own_emergency_contacts" ON emergency_contacts;
CREATE POLICY "update_own_emergency_contacts" ON emergency_contacts FOR UPDATE
  TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete_own_emergency_contacts" ON emergency_contacts;
CREATE POLICY "delete_own_emergency_contacts" ON emergency_contacts FOR DELETE
  TO authenticated USING (auth.uid() = user_id);
