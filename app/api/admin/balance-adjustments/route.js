import { NextResponse } from 'next/server';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';

export async function POST(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    if (auth.role === 'agent') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const amountMinor = Number(body.amountMinor);
    if (!body.financialAccountId) return NextResponse.json({ error: 'financialAccountId required' }, { status: 400 });
    if (!['credit', 'debit'].includes(body.operation)) return NextResponse.json({ error: 'Invalid operation' }, { status: 400 });
    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) return NextResponse.json({ error: 'Amount must be a positive integer in minor units' }, { status: 400 });
    if (!body.currencyCode) return NextResponse.json({ error: 'Currency required' }, { status: 400 });
    if (!body.reason?.trim()) return NextResponse.json({ error: 'A reason is required' }, { status: 400 });

    const idempotencyKey = body.idempotencyKey || `adj-${crypto.randomUUID()}`;
    const { data, error } = await auth.supabase.rpc('execute_admin_balance_adjustment', {
      p_idempotency_key: idempotencyKey,
      p_actor_id: auth.user.id,
      p_actor_authorized: true,
      p_financial_account_id: body.financialAccountId,
      p_operation: body.operation,
      p_amount_minor: amountMinor,
      p_currency_code: body.currencyCode,
      p_reason: body.reason.trim(),
      p_admin_reference: body.adminRef?.trim() || null,
    });

    if (error) {
      const insufficient = error.message?.toLower?.().includes('insufficient');
      return NextResponse.json({ error: error.message }, { status: insufficient ? 422 : 400 });
    }

    return NextResponse.json({ ...data, idempotencyKey, isSimulation: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
