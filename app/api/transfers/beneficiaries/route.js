import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

async function getUser(supabase, request) {
  const token = (request.headers.get('authorization') || '').replace('Bearer ', '');
  if (!token) return null;
  const { data: { user }, error } = await supabase.auth.getUser(token);
  return error ? null : user;
}

/** GET /api/transfers/beneficiaries — list customer's beneficiaries */
export async function GET(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const user     = await getUser(supabase, request);
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { data, error } = await supabase
      .from('beneficiaries')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ beneficiaries: data || [] });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/** POST /api/transfers/beneficiaries — add a beneficiary */
export async function POST(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const user     = await getUser(supabase, request);
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const { nickname, recipientName, recipientType, bankName, accountNumber,
            sortCode, iban, bic, currencyCode, countryCode, SORELOAccountId,
            bankDirectoryId, bankCode, bankProvider, paymentMethod,
            institutionNumber, transitNumber, routingType } = body;

    if (!nickname?.trim())       return NextResponse.json({ error: 'Nickname required' }, { status: 400 });
    if (!recipientName?.trim())  return NextResponse.json({ error: 'Recipient name required' }, { status: 400 });
    if (!currencyCode)           return NextResponse.json({ error: 'Currency required' }, { status: 400 });

    const { data, error } = await supabase
      .from('beneficiaries')
      .insert({
        user_id:            user.id,
        nickname:           nickname.trim(),
        recipient_name:     recipientName.trim(),
        recipient_type:     recipientType || 'external',
        bank_name:          bankName || null,
        account_number:     accountNumber || null,
        sort_code:          sortCode || null,
        iban:               iban || null,
        bic:                bic || null,
        currency_code:      currencyCode,
        country_code:       countryCode || null,
        veltrix_account_id: SORELOAccountId || null,
        metadata: {
          bankDirectoryId: bankDirectoryId || null,
          bankCode: bankCode || sortCode || null,
          bankProvider: bankProvider || null,
          paymentMethod: paymentMethod || null,
          institutionNumber: institutionNumber || null,
          transitNumber: transitNumber || null,
          routingType: routingType || null,
        },
      })
      .select('*')
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ beneficiary: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/** DELETE /api/transfers/beneficiaries — deactivate one of the customer's saved recipients */
export async function DELETE(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const user = await getUser(supabase, request);
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { beneficiaryId } = await request.json().catch(() => ({}));
    if (!beneficiaryId) return NextResponse.json({ error: 'beneficiaryId required' }, { status: 400 });

    const { data, error } = await supabase.from('beneficiaries')
      .update({ is_active: false })
      .eq('id', beneficiaryId)
      .eq('user_id', user.id)
      .select('id')
      .maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: 'Beneficiary not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
