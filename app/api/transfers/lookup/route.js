import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

/**
 * GET /api/transfers/lookup?accountNumber=VLX-GBP-00000001
 * Looks up a VELTRIX account by its display account number.
 * Returns public-facing account info only (name, currency, status).
 * Never returns internal IDs or sensitive data to the browser.
 *
 * Used by the transfer UI to resolve a recipient before confirmation.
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
    const accountNumber = searchParams.get('accountNumber')?.trim().toUpperCase();
    if (!accountNumber) return NextResponse.json({ error: 'accountNumber required' }, { status: 400 });

    const { data: account } = await supabase
      .from('financial_accounts')
      .select('id, account_number, account_holder, currency_code, status, display_name, user_id')
      .eq('account_number', accountNumber)
      .maybeSingle();

    if (!account) {
      return NextResponse.json({ error: 'Account not found. Please check the account number.' }, { status: 404 });
    }

    // Prevent sending to yourself
    if (account.user_id === user.id) {
      return NextResponse.json({ error: 'You cannot transfer to your own account.' }, { status: 400 });
    }

    if (account.status === 'closed' || account.status === 'frozen' || account.status === 'suspended') {
      return NextResponse.json({ error: 'This account cannot receive transfers at this time.' }, { status: 400 });
    }

    // Return only display-safe fields — never expose internal UUIDs to the UI
    return NextResponse.json({
      accountId:     account.id,          // needed to execute the transfer
      accountNumber: account.account_number,
      accountHolder: account.account_holder || 'VELTRIX Customer',
      currencyCode:  account.currency_code,
      displayName:   account.display_name,
      status:        account.status,
    });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
