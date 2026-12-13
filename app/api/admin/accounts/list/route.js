import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

/**
 * GET /api/admin/accounts/list
 * Two separate queries — no Supabase foreign key joins.
 * This avoids the 500 errors caused by relationship aliases.
 */
export async function GET(request) {
  try {
    const supabase   = getSupabaseServiceClient();
    const authHeader = (request.headers.get('authorization') || '').replace('Bearer ', '').trim();

    const { data: { user }, error: authErr } = await supabase.auth.getUser(authHeader);
    if (authErr || !user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || '').trim().toLowerCase();

    // Query 1: all financial accounts (no joins)
    const { data: accounts, error: accErr } = await supabase
      .from('financial_accounts')
      .select('id, account_number, account_reference, account_type, currency_code, status, kyc_status, account_holder, display_name, created_at, user_id')
      .order('created_at', { ascending: false })
      .limit(500);

    if (accErr) {
      console.error('[VELTRIX] accounts query error:', accErr.message);
      return NextResponse.json({ error: accErr.message }, { status: 500 });
    }

    const all = accounts || [];
    if (all.length === 0) return NextResponse.json({ accounts: [], total: 0 });

    // Query 2: profiles for the user IDs we found
    const userIds = [...new Set(all.map(a => a.user_id).filter(Boolean))];
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, first_name, last_name, phone, country_code')
      .in('id', userIds);

    const profileMap = {};
    (profiles || []).forEach(p => { profileMap[p.id] = p; });

    // Query 3: sim_balances for all account IDs
    const accountIds = all.map(a => a.id);
    const { data: balances } = await supabase
      .from('sim_balances')
      .select('financial_account_id, balance_minor, currency_code, last_updated_at')
      .in('financial_account_id', accountIds);

    const balanceMap = {};
    (balances || []).forEach(b => { balanceMap[b.financial_account_id] = b; });

    // Merge everything together
    const merged = all.map(acc => ({
      ...acc,
      profile:     profileMap[acc.user_id] || null,
      sim_balance: balanceMap[acc.id]      || null,
    }));

    // Filter by search query in JS
    const filtered = q
      ? merged.filter(a => {
          const number = (a.account_number || '').toLowerCase();
          const holder = (a.account_holder || '').toLowerCase();
          const fname  = (a.profile?.first_name || '').toLowerCase();
          const lname  = (a.profile?.last_name  || '').toLowerCase();
          return (
            number.includes(q) ||
            holder.includes(q) ||
            fname.includes(q)  ||
            lname.includes(q)  ||
            `${fname} ${lname}`.includes(q)
          );
        })
      : merged;

    return NextResponse.json({ accounts: filtered, total: filtered.length });
  } catch (err) {
    console.error('[VELTRIX] accounts/list error:', err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
