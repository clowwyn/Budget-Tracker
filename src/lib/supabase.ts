import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

/** Browser Supabase client. Uses only the public URL + publishable/anon key. */
export const supabase = createClient(
  supabaseUrl || 'https://missing-project.supabase.co',
  supabaseKey || 'missing-publishable-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
  },
);

export function appBaseUrl(): string {
  return new URL(import.meta.env.BASE_URL, window.location.href).toString();
}
