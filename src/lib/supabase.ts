import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});

export type KnownObject = {
  id: string;
  user_id: string;
  tag_name: string;
  category: 'person' | 'object';
  image_data: string;
  created_at: string;
};

export type VoiceInstruction = {
  id: string;
  user_id: string;
  label: string;
  instruction: string;
  created_at: string;
};

export type SosEvent = {
  id: string;
  user_id: string;
  latitude: number | null;
  longitude: number | null;
  trigger_reason: string | null;
  created_at: string;
};

export type EmergencyContact = {
  id: string;
  user_id: string;
  contact_email: string;
  display_name: string | null;
  created_at: string;
};

export type AuthActivity = {
  id: string;
  user_id: string;
  event_type: 'signup' | 'signin' | 'signout';
  user_agent: string | null;
  created_at: string;
};
