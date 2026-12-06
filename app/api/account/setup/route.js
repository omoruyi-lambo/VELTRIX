import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

/**
 * POST /api/account/setup
 * Called once after a user logs in for the first time.
 * Creates a default GBP financial account + initial balance if none exists.
 * Safe to call multiple times — idempotent.
 */
export async function POST(request) {
  try {
    const supabase   = getSupabaseServiceClient();
    const authHeader = request.headers.get('authorization') || '';
    const token      = authHeader.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    // Check if user already has a financial account
    const { data: existing } = await supabase
      .from('financial_accounts')
      .select('id, account_number, currency_code, status')
      .eq('user_id', user.id)
      .maybeSingle();

    if (existing) {
      // Account already exists — check if balance exists
      const { data: bal } = await supabase
        .from('sim_balances')
        .select('balance_minor')
        .eq('financial_account_id', existing.id)
        .maybeSingle();

      // Create balance if missing
      if (!bal) {
        await supabase.from('sim_balances').insert({
          financial_account_id: existing.id,
          user_id:              user.id,
          currency_code:        existing.currency_code,
          balance_minor:        1000000, // £10,000.00
          is_simulation:        true,
        });
      }

      return NextResponse.json({ account: existing, created: false });
    }

    // Generate unique account number
    const { data: countData } = await supabase
      .from('financial_accounts')
      .select('account_number')
      .like('account_number', 'VLX-GBP-%')
      .order('account_number', { ascending: false })
      .limit(1)
      .maybeSingle();

    let nextSeq = 1;
    if (countData?.account_number) {
      const parts = countData.account_number.split('-');
      const lastNum = parseInt(parts[parts.length - 1], 10);
      if (!isNaN(lastNum)) nextSeq = lastNum + 1;
    }
    const accountNumber = `VLX-GBP-${String(nextSeq).padStart(8, '0')}`;

    // Build holder name from metadata
    const firstName  = user.user_metadata?.first_name || '';
    const lastName   = user.user_metadata?.last_name  || '';
    const holderName = `${firstName} ${lastName}`.trim() || user.email.split('@')[0];

    // Create the financial account
    const { data: account, error: accError } = await supabase
      .from('financial_accounts')
      .insert({
        user_id:           user.id,
        institution_id:    null,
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
      // Handle race condition — another request created the account first
      if (accError.code === '23505') {
        const { data: raceExisting } = await supabase
          .from('financial_accounts')
          .select('id, account_number, currency_code, status')
          .eq('user_id', user.id)
          .single();
        return NextResponse.json({ account: raceExisting, created: false });
      }
      throw new Error(`Account creation failed: ${accError.message}`);
    }

    // Create initial balance
    await supabase.from('sim_balances').insert({
      financial_account_id: account.id,
      user_id:              user.id,
      currency_code:        'GBP',
      balance_minor:        1000000, // £10,000.00
      is_simulation:        true,
    });

    return NextResponse.json({ account, created: true });
  } catch (err) {
    console.error('[VELTRIX] account/setup error:', err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
