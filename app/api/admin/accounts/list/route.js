import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

/**
 * GET /api/admin/accounts/list?q=search
 * Returns all financial accounts with profile data and sim balances.
 * Filtering is done in JavaScript after fetching — avoids complex Supabase
 * query syntax issues with joined table filters.
 */
export async function GET(request) {
  try {
    const supabase   = getSupabaseServiceClient();
    const authHeader = (request.headers.get('authorization') || '').replace('Bearer ', '').trim();

    const { data: { user }, error: authErr } = await supabase.auth.getUser(authHeader);
    if (authErr || !user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q')?.trim().toLowerCase() || '';

    // Fetch all accounts with profiles and balances
    const { data: accounts, error } = await supabase
      .from('financial_accounts')
      .select(`
        id,
        account_number,
        account_reference,
        account_type,
        currency_code,
        status,
        kyc_status,
        account_holder,
        display_name,
        created_at,
        user_id,
        profiles:user_id ( first_name, last_name, phone, country_code ),
        sim_balances ( balance_minor, currency_code, last_updated_at )
      `)
      .order('created_at', { ascending: false })
      .limit(500);

    if (error) {
      console.error('[VELTRIX] accounts/list error:', error.message);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const all = accounts || [];

    // Filter by search query in JavaScript
    const filtered = q
      ? all.filter(a => {
          const number  = (a.account_number  || '').toLowerCase();
          const holder  = (a.account_holder  || '').toLowerCase();
          const ref     = (a.account_reference || '').toLowerCase();
          const fname   = (a.profiles?.first_name || '').toLowerCase();
          const lname   = (a.profiles?.last_name  || '').toLowerCase();
          const full    = `${fname} ${lname}`.trim();
          return (
            number.includes(q) ||
            holder.includes(q) ||
            ref.includes(q)    ||
            fname.includes(q)  ||
            lname.includes(q)  ||
            full.includes(q)
          );
        })
      : all;

    return NextResponse.json({ accounts: filtered, total: filtered.length });
  } catch (err) {
    console.error('[VELTRIX] accounts/list unhandled:', err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
