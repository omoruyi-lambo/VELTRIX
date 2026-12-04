import { createClient } from '@supabase/supabase-js';

/**
 * Server-only Supabase service-role client.
 *
 * SECURITY RULES — this file must NEVER be imported in:
 *   - 'use client' components
 *   - Client-side pages
 *   - Any file that could be bundled into the browser
 *
 * The service-role key bypasses Row Level Security.
 * Use it ONLY for:
 *   - Ledger operations (journal postings, audit logs)
 *   - Admin-initiated account operations
 *   - Maker-checker approvals
 *   - Background jobs and webhooks
 *
 * Required .env.local (server-only — never NEXT_PUBLIC_):
 *   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
 *   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
 */
export function getSupabaseServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      '[VELTRIX] Service client requires SUPABASE_SERVICE_ROLE_KEY. ' +
      'This variable must only exist in server environments. ' +
      'Never expose it to the browser.'
    );
  }

  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession:   false,
    },
  });
}
