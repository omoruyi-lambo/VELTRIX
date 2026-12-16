import { NextResponse } from 'next/server';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';

export async function GET(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const supabase = auth.supabase;
    const [authUsers, accounts, transfers, pendingTransfers, transferCount, conversations] = await Promise.all([
      supabase.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      supabase.from('financial_accounts').select('id, status, currency_code, user_id, account_number'),
      supabase.from('sim_transfers').select('id, reference, transfer_type, status, sender_currency, destination_currency, total_debit_minor, initiated_at, sender_user_id').order('initiated_at', { ascending: false }).limit(10),
      supabase.from('sim_transfers').select('id', { count: 'exact', head: true }).in('status', ['pending', 'processing', 'compliance_review']),
      supabase.from('sim_transfers').select('id', { count: 'exact', head: true }),
      supabase.from('support_conversations').select('id, status, unread_by_admin, last_message_at').in('status', ['open', 'waiting', 'active', 'escalated']),
    ]);

    if (authUsers.error) return NextResponse.json({ error: `Unable to load registered users: ${authUsers.error.message}` }, { status: 500 });

    const accountRows = accounts.data || [];
    const transferRows = transfers.data || [];
    const openConversations = conversations.data || [];

    return NextResponse.json({
      totals: {
        registeredCustomers: authUsers.data?.users?.length || 0,
        activeCustomers: accountRows.filter(account => account.status === 'active').length,
        suspendedCustomers: accountRows.filter(account => account.status === 'suspended').length,
        totalAccounts: accountRows.length,
        pendingTransfers: pendingTransfers.count ?? 0,
        totalTransferActivity: transferCount.count ?? 0,
        pendingSupport: openConversations.length,
      },
      recentTransactions: transferRows,
      recentTransfers: transferRows,
      pendingSupportConversations: openConversations,
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
