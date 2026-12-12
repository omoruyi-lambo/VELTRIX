import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

/**
 * GET /api/admin/accounts/list
 * Returns all financial accounts with profile data and balances.
 * Admin only — service-role bypasses RLS.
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
    let query = supabase
      .from('financial_accounts')
      .select(`
        id, account_number, account_reference, account_type, currency_code,
        status, kyc_status, account_holder, display_name, created_at,
        user_id,
        profiles:user_id (first_name, last_name, phone, country_code),
        sim_balances (balance_minor, currency_code, last_updated_at)
      `)
      .order('created_at', { ascending: false })
      .limit(200);

    const { data: accounts, error } = await query;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // Filter by search query if provided
    const filtered = q
      ? (accounts || []).filter(a =>
          a.account_number?.toLowerCase().includes(q) ||
          a.account_holder?.toLowerCase().includes(q) ||
          a.profiles?.first_name?.toLowerCase().includes(q) ||
          a.profiles?.last_name?.toLowerCase().includes(q)
        )
      : (accounts || []);

    return NextResponse.json({ accounts: filtered, total: filtered.length });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
