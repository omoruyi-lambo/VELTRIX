import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import {
  executeInternalSimTransfer,
  executeInternationalSimTransfer,
  getCustomerTransfers,
  getSimBalance,
} from '@/lib/db/simTransfers';
import { generateIdempotencyKey } from '@/lib/db/idempotency';

async function getUser(supabase, request) {
  const token = (request.headers.get('authorization') || '').replace('Bearer ', '');
  if (!token) return null;
  const { data: { user }, error } = await supabase.auth.getUser(token);
  return error ? null : user;
}

/** GET /api/transfers */
export async function GET(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const user     = await getUser(supabase, request);
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const limit  = parseInt(searchParams.get('limit')  || '50', 10);
    const offset = parseInt(searchParams.get('offset') || '0',  10);

    const transfers = await getCustomerTransfers(user.id, limit, offset);
    return NextResponse.json({ transfers });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/** POST /api/transfers */
export async function POST(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const user     = await getUser(supabase, request);
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const {
      transferType,
      senderAccountId,
      amountMinor,
      destinationCurrency,
      description,
      transferReference,
      beneficiaryId,
      recipientAccountId,
      recipientName,
      recipientAccountNumber,
      recipientBankName,
      recipientCountry,
      recipientIban,
      recipientBic,
      idempotencyKey,
    } = body;

    if (!senderAccountId) return NextResponse.json({ error: 'senderAccountId required' }, { status: 400 });
    if (!amountMinor || !Number.isInteger(amountMinor) || amountMinor <= 0) {
      return NextResponse.json({ error: 'amountMinor must be a positive integer' }, { status: 400 });
    }
    if (!['internal','international'].includes(transferType)) {
      return NextResponse.json({ error: 'transferType must be internal or international' }, { status: 400 });
    }

    // Verify sender account ownership
    const { data: senderAccount } = await supabase
      .from('financial_accounts')
      .select('id, user_id, currency_code, status, account_number')
      .eq('id', senderAccountId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (!senderAccount) return NextResponse.json({ error: 'Sender account not found' }, { status: 404 });
    if (!['active','pending'].includes(senderAccount.status)) {
      return NextResponse.json({ error: `Account is ${senderAccount.status} and cannot be used for transfers` }, { status: 400 });
    }

    // Verify balance exists
    const bal = await getSimBalance(senderAccountId);
    if (!bal) return NextResponse.json({ error: 'No balance found for this account. Contact support.' }, { status: 400 });

    const iKey = idempotencyKey || generateIdempotencyKey('TXN');

    if (transferType === 'internal') {
      if (!recipientAccountId) return NextResponse.json({ error: 'recipientAccountId required' }, { status: 400 });

      const { data: recipientAccount } = await supabase
        .from('financial_accounts')
        .select('id, user_id, currency_code, status, account_number, account_holder')
        .eq('id', recipientAccountId)
        .maybeSingle();

      if (!recipientAccount) return NextResponse.json({ error: 'Recipient account not found' }, { status: 404 });
      if (['closed','frozen','suspended'].includes(recipientAccount.status)) {
        return NextResponse.json({ error: 'Recipient account cannot receive transfers' }, { status: 400 });
      }

      const result = await executeInternalSimTransfer({
        senderUserId:        user.id,
        senderAccountId,
        senderCurrency:      senderAccount.currency_code,
        amountMinor,
        recipientAccountId,
        recipientUserId:     recipientAccount.user_id,
        recipientName:       recipientName || recipientAccount.account_holder || 'VELTRIX Customer',
        destinationCurrency: destinationCurrency || recipientAccount.currency_code,
        description,
        transferReference,
        beneficiaryId,
        idempotencyKey: iKey,
      });

      return NextResponse.json(result);
    }

    // International
    if (!recipientName?.trim()) return NextResponse.json({ error: 'recipientName required' }, { status: 400 });

    const result = await executeInternationalSimTransfer({
      senderUserId:          user.id,
      senderAccountId,
      senderCurrency:        senderAccount.currency_code,
      amountMinor,
      recipientName:         recipientName.trim(),
      recipientAccountNumber: recipientAccountNumber || null,
      recipientBankName:     recipientBankName || null,
      recipientCountry:      recipientCountry || null,
      recipientIban:         recipientIban || null,
      recipientBic:          recipientBic || null,
      destinationCurrency:   destinationCurrency || senderAccount.currency_code,
      description,
      transferReference,
      beneficiaryId,
      idempotencyKey: iKey,
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err.message.toLowerCase().includes('insufficient')) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
