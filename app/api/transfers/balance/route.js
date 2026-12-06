import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

/**
 * GET /api/transfers/balance?accountId=xxx
 * Returns the simulated balance for a customer's account.
 * Only returns balance for the authenticated customer's own accounts.
 */
export async function GET(request) {
  try {
    const supabase   = getSupabaseServiceClient();
    const authHeader = request.headers.get('authorization') || '';
    const token      = authHeader.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const accountId = searchParams.get('accountId');
    if (!accountId) return NextResponse.json({ error: 'accountId required' }, { status: 400 });

    // Verify ownership
    const { data: account } = await supabase
      .from('financial_accounts')
      .select('id, currency_code, account_number, status')
      .eq('id', accountId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (!account) return NextResponse.json({ error: 'Account not found' }, { status: 404 });

    const { data: balance } = await supabase
      .from('sim_balances')
      .select('balance_minor, currency_code, last_updated_at')
      .eq('financial_account_id', accountId)
      .maybeSingle();

    return NextResponse.json({
      accountId,
      balance:      balance?.balance_minor ?? null,
      currencyCode: balance?.currency_code ?? account.currency_code,
      updatedAt:    balance?.last_updated_at ?? null,
      isSimulation: true,
    });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
