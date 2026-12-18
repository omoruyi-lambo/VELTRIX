import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

async function getUser(request, supabase) {
  const token = (request.headers.get('authorization') || '').replace('Bearer ', '').trim();
  if (!token) return null;
  const { data, error } = await supabase.auth.getUser(token);
  return error ? null : data?.user || null;
}

export async function GET(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const user = await getUser(request, supabase);
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    const { data, error } = await supabase.from('deposit_requests').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
    if (error) throw error;
    return NextResponse.json({ deposits: data || [] });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const user = await getUser(request, supabase);
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
    const body = await request.json().catch(() => ({}));
    const amountMinor = Number(body.amountMinor);
    if (!body.financialAccountId || !Number.isSafeInteger(amountMinor) || amountMinor <= 0 || !body.currencyCode || !body.fundingMethod) {
      return NextResponse.json({ error: 'Account, positive amount, currency and funding method are required.' }, { status: 400 });
    }
    if (!['bank_transfer', 'admin_assisted'].includes(body.fundingMethod)) {
      return NextResponse.json({ error: 'Online deposits are not available until a payment provider is configured.' }, { status: 400 });
    }
    const { data: account } = await supabase.from('financial_accounts')
      .select('id, user_id, currency_code, status').eq('id', body.financialAccountId).eq('user_id', user.id).maybeSingle();
    if (!account) return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    if (account.currency_code !== body.currencyCode) return NextResponse.json({ error: 'Currency does not match the account.' }, { status: 400 });
    if (!['active', 'pending'].includes(account.status)) return NextResponse.json({ error: 'This account cannot receive deposits.' }, { status: 400 });

    const reference = `DEP-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const { data, error } = await supabase.from('deposit_requests').insert({
      reference, user_id: user.id, financial_account_id: account.id, amount_minor: amountMinor,
      currency_code: body.currencyCode, funding_method: body.fundingMethod,
      payment_reference: body.paymentReference?.trim() || null,
      metadata: { isSimulation: true },
    }).select('*').single();
    if (error) throw error;
    return NextResponse.json({ deposit: data, isSimulation: true }, { status: 201 });
  } catch (error) {
    const status = error.code === '23505' ? 409 : 500;
    return NextResponse.json({ error: status === 409 ? 'A deposit with this payment reference already exists.' : error.message }, { status });
  }
}
