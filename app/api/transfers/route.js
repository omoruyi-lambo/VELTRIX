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

/** GET /api/transfers — customer transfer history */
export async function GET(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const user     = await getUser(supabase, request);
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const limit  = parseInt(searchParams.get('limit')  || '50', 10);
    const offset = parseInt(searchParams.get('offset') || '0',  10);

    const transfers = await getCustomerTransfers(user.id, limit, offset);
    return NextResponse.json({ transfers, isSimulation: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/** POST /api/transfers — submit a simulated transfer */
export async function POST(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const user     = await getUser(supabase, request);
    if (!user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const {
      transferType,       // 'internal' | 'international'
      senderAccountId,
      amountMinor,
      destinationCurrency,
      description,
      transferReference,
      beneficiaryId,
      // Internal
      recipientAccountId,
      // International
      recipientName,
      recipientAccountNumber,
      recipientBankName,
      recipientCountry,
      recipientIban,
      recipientBic,
      // Idempotency
      idempotencyKey,
    } = body;

    // ── Input validation ──
    if (!senderAccountId)     return NextResponse.json({ error: 'senderAccountId required' }, { status: 400 });
    if (!amountMinor || !Number.isInteger(amountMinor) || amountMinor <= 0) {
      return NextResponse.json({ error: 'amountMinor must be a positive integer' }, { status: 400 });
    }
    if (!['internal','international'].includes(transferType)) {
      return NextResponse.json({ error: 'transferType must be internal or international' }, { status: 400 });
    }

    // ── Verify sender account ownership and status ──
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

    // ── Check simulated balance ──
    const bal = await getSimBalance(senderAccountId);
    if (!bal) return NextResponse.json({ error: 'No simulated balance found for this account. Contact support.' }, { status: 400 });

    const iKey = idempotencyKey || generateIdempotencyKey('SIM');

    if (transferType === 'internal') {
      if (!recipientAccountId) return NextResponse.json({ error: 'recipientAccountId required for internal transfer' }, { status: 400 });

      // Fetch recipient account
      const { data: recipientAccount } = await supabase
        .from('financial_accounts')
        .select('id, user_id, currency_code, status, account_number')
        .eq('id', recipientAccountId)
        .maybeSingle();

      if (!recipientAccount) return NextResponse.json({ error: 'Recipient account not found' }, { status: 404 });
      if (recipientAccount.status === 'closed' || recipientAccount.status === 'frozen') {
        return NextResponse.json({ error: 'Recipient account is not eligible to receive transfers' }, { status: 400 });
      }

      const result = await executeInternalSimTransfer({
        senderUserId:        user.id,
        senderAccountId,
        senderCurrency:      senderAccount.currency_code,
        amountMinor,
        recipientAccountId,
        recipientUserId:     recipientAccount.user_id,
        recipientName:       body.recipientName || 'VELTRIX Customer',
        destinationCurrency: destinationCurrency || recipientAccount.currency_code,
        description,
        transferReference,
        beneficiaryId,
        idempotencyKey:      iKey,
      });

      return NextResponse.json({ ...result, isSimulation: true, notice: 'VELTRIX DEMO: Simulated transfer. No real funds moved.' });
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
      idempotencyKey:        iKey,
    });

    return NextResponse.json({ ...result, isSimulation: true, notice: 'VELTRIX DEMO: Simulated transfer. No real funds moved.' });
  } catch (err) {
    if (err.message.includes('Insufficient simulated balance')) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
