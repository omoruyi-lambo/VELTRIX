import { createClient } from '@supabase/supabase-js';

/**
 * Server-side Supabase client.
 * Use only in Server Components, Route Handlers and Server Actions.
 * Never import this in 'use client' files.
 *
 * Uses the anon key (not service role) for auth-gated operations.
 * If you need elevated privileges for admin tasks, use the service role
 * key exclusively in a secure server environment and never expose it.
 *
 * Required .env.local:
 *   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
 */
export function getSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    console.warn('[VELTRIX] Supabase credentials not configured on server.');
    return null;
  }

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
