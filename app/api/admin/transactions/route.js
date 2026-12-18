import { NextResponse } from 'next/server';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';

export async function GET(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth || auth.role === 'agent') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const { searchParams } = new URL(request.url);
    const limit = Math.min(500, Math.max(1, Number.parseInt(searchParams.get('limit') || '200', 10)));
    const [transfers, adjustments] = await Promise.all([
      auth.supabase.from('sim_transfers').select('*').order('initiated_at', { ascending: false }).limit(limit),
      auth.supabase.from('balance_adjustments').select('id,reference,financial_account_id,operation,amount_minor,currency_code,reason,status,created_at,posted_at').order('created_at', { ascending: false }).limit(limit),
    ]);
    if (transfers.error) return NextResponse.json({ error: transfers.error.message }, { status: 500 });
    if (adjustments.error) return NextResponse.json({ error: adjustments.error.message }, { status: 500 });

    const accountIds = [...new Set([
      ...(transfers.data || []).map(row => row.sender_account_id),
      ...(adjustments.data || []).map(row => row.financial_account_id),
    ].filter(Boolean))];
    const { data: accounts, error: accountError } = accountIds.length
      ? await auth.supabase.from('financial_accounts').select('id,user_id,account_holder,account_number,account_reference').in('id', accountIds)
      : { data: [], error: null };
    if (accountError) return NextResponse.json({ error: accountError.message }, { status: 500 });
    const accountMap = new Map((accounts || []).map(account => [account.id, account]));

    const rows = [
      ...(transfers.data || []).map(row => {
        const account = accountMap.get(row.sender_account_id);
        return { id: row.id, reference: row.reference, userId: row.sender_user_id, customer: account?.account_holder || row.sender_user_id, accountNumber: account?.account_number || account?.account_reference, recipient: row.recipient_name, type: row.transfer_type, amountMinor: row.total_debit_minor, currency: row.sender_currency, status: row.status, createdAt: row.initiated_at, isSimulation: row.is_simulation, description: row.description, source: 'transfer' };
      }),
      ...(adjustments.data || []).map(row => {
        const account = accountMap.get(row.financial_account_id);
        return { id: row.id, reference: row.reference, userId: account?.user_id, customer: account?.account_holder || account?.user_id || 'Customer', accountNumber: account?.account_number || account?.account_reference, type: `balance ${row.operation}`, amountMinor: row.amount_minor, currency: row.currency_code, status: row.status, createdAt: row.posted_at || row.created_at, isSimulation: true, description: row.reason, source: 'adjustment' };
      }),
    ].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)).slice(0, limit);
    return NextResponse.json({ transactions: rows });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
