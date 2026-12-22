import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

/**
 * POST /api/account/setup
 * Idempotent — safe to call on every dashboard load.
 * Creates a GBP financial account with a zero opening balance for verified users who have none.
 *
 * Uses the provision_account_for_user() PostgreSQL function (atomic, sequence-based).
 * Falls back to direct INSERT if the function does not exist yet.
 */
export async function POST(request) {
  try {
    const supabase   = getSupabaseServiceClient();
    const authHeader = request.headers.get('authorization') || '';
    const token      = authHeader.replace('Bearer ', '').trim();
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    // Check if user already has a financial account
    const { data: existing } = await supabase
      .from('financial_accounts')
      .select('id, account_number, account_reference, currency_code, status, display_name, account_holder')
      .eq('user_id', user.id)
      .maybeSingle();

    if (existing) {
      // Ensure balance row exists
      const { data: bal } = await supabase
        .from('sim_balances')
        .select('balance_minor')
        .eq('financial_account_id', existing.id)
        .maybeSingle();

      if (!bal) {
        await supabase.from('sim_balances').insert({
          financial_account_id: existing.id,
          user_id:              user.id,
          currency_code:        existing.currency_code,
          // New accounts must never receive funds during provisioning.
          balance_minor:        0,
          is_simulation:        true,
        }).then(() => {});
      }

      return NextResponse.json({ account: existing, created: false });
    }

    // Try the atomic provision_account_for_user() function first
    const { data: rpcResult, error: rpcError } = await supabase
      .rpc('provision_account_for_user', { p_user_id: user.id });

    if (!rpcError && rpcResult) {
      // Fetch the newly created account
      const { data: newAccount } = await supabase
        .from('financial_accounts')
        .select('id, account_number, account_reference, currency_code, status, display_name, account_holder')
        .eq('user_id', user.id)
        .single();
      return NextResponse.json({ account: newAccount, created: true });
    }

    // Fallback: direct INSERT with simple sequence approach
    console.warn('[SORELO] provision_account_for_user RPC not available, falling back to direct insert:', rpcError?.message);

    // Build account number — fetch highest existing to avoid collisions
    const { data: maxRow } = await supabase
      .from('financial_accounts')
      .select('account_number')
      .like('account_number', 'VLX-GBP-%')
      .order('account_number', { ascending: false })
      .limit(1)
      .maybeSingle();

    let nextSeq = 1;
    if (maxRow?.account_number) {
      const parts = maxRow.account_number.split('-');
      const n     = parseInt(parts[parts.length - 1], 10);
      if (!isNaN(n)) nextSeq = n + 1;
    }
    const accountNumber = `VLX-GBP-${String(nextSeq).padStart(8, '0')}`;
    const holderName    = `${user.user_metadata?.first_name || ''} ${user.user_metadata?.last_name || ''}`.trim() || user.email.split('@')[0];

    // Get or create institution — check for any existing institution first
    let institutionId = null;
    try {
      // Find any active institution (slug may be 'veltrix', 'SORELO', or 'sorelo')
      const { data: inst } = await supabase
        .from('institutions')
        .select('id')
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (inst) {
        institutionId = inst.id;
      } else {
        const { data: newInst } = await supabase
          .from('institutions')
          .insert({ name: 'SORELO', slug: 'sorelo', country_code: 'GB', operating_currency: 'GBP', status: 'active' })
          .select('id')
          .single();
        institutionId = newInst?.id || null;
      }
    } catch {
      // institution table may not exist yet — will fail on NOT NULL if required
    }

    const { data: account, error: accError } = await supabase
      .from('financial_accounts')
      .insert({
        user_id:           user.id,
        institution_id:    institutionId,
        account_reference: `REF-${user.id.slice(0, 8).toUpperCase()}-GBP`,
        account_number:    accountNumber,
        account_type:      'current',
        currency_code:     'GBP',
        status:            'active',
        display_name:      'GBP Current Account',
        account_holder:    holderName,
        kyc_status:        'pending',
      })
      .select('id, account_number, currency_code, status, display_name, account_holder')
      .single();

    if (accError) {
      // 23505 = unique_violation — another concurrent request beat us
      if (accError.code === '23505') {
        const { data: raceExisting } = await supabase
          .from('financial_accounts')
          .select('id, account_number, currency_code, status')
          .eq('user_id', user.id)
          .single();
        return NextResponse.json({ account: raceExisting, created: false });
      }
      console.error('[SORELO] account/setup insert error:', accError.message);
      throw new Error(accError.message);
    }

    await supabase.from('sim_balances').insert({
      financial_account_id: account.id,
      user_id:              user.id,
      currency_code:        'GBP',
      // New accounts must never receive funds during provisioning.
      balance_minor:        0,
      is_simulation:        true,
    }).then(() => {});

    return NextResponse.json({ account, created: true });
  } catch (err) {
    console.error('[SORELO] account/setup error:', err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
