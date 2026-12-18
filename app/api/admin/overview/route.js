import { NextResponse } from 'next/server';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';

async function loadAllBalances(supabase) {
  const rows = [];
  for (let offset = 0; offset < 100000; offset += 1000) {
    const result = await supabase.from('sim_balances')
      .select('balance_minor, currency_code, financial_account_id')
      .range(offset, offset + 999);
    if (result.error) return result;
    rows.push(...(result.data || []));
    if ((result.data || []).length < 1000) return { data: rows, error: null };
  }
  return { data: rows, error: null };
}

export async function GET(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const supabase = auth.supabase;
    const userRows = [];
    for (let page = 1; page <= 100; page += 1) {
      const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) return NextResponse.json({ error: `Unable to load registered users: ${error.message}` }, { status: 500 });
      const pageUsers = data?.users || [];
      userRows.push(...pageUsers);
      if (pageUsers.length < 1000) break;
    }

    const [accountCount, activeAccountCount, balances, transfers, pendingTransfers, completedTransfers, transferCount, conversations, unreadSupportMessages] = await Promise.all([
      supabase.from('financial_accounts').select('id', { count: 'exact', head: true }),
      supabase.from('financial_accounts').select('id', { count: 'exact', head: true }).eq('status', 'active'),
      loadAllBalances(supabase),
      supabase.from('sim_transfers').select('id, reference, transfer_type, status, sender_currency, destination_currency, total_debit_minor, initiated_at, sender_user_id').order('initiated_at', { ascending: false }).limit(10),
      supabase.from('sim_transfers').select('id', { count: 'exact', head: true }).in('status', ['pending', 'processing', 'compliance_review']),
      supabase.from('sim_transfers').select('id', { count: 'exact', head: true }).eq('status', 'completed'),
      supabase.from('sim_transfers').select('id', { count: 'exact', head: true }),
      supabase.from('support_conversations').select('id, status, last_message_at').in('status', ['open', 'waiting', 'active', 'escalated']),
      supabase.from('support_messages').select('id, conversation_id, unread_by_admin, sender_type').eq('unread_by_admin', true).eq('sender_type', 'customer'),
    ]);

    const queryErrors = [accountCount, activeAccountCount, balances, transfers, pendingTransfers, completedTransfers, transferCount, conversations, unreadSupportMessages]
      .filter(result => result.error);
    if (queryErrors.length) {
      console.error('[SORELO] Admin metrics query failed:', queryErrors[0].error.message);
      return NextResponse.json({ error: 'Unable to load admin metrics. Please try again shortly.' }, { status: 500 });
    }

    const balanceRows = balances.data || [];
    const transferRows = transfers.data || [];
    const unreadByConversation = (unreadSupportMessages.data || []).reduce((counts, message) => {
      counts[message.conversation_id] = (counts[message.conversation_id] || 0) + 1;
      return counts;
    }, {});
    const openConversations = (conversations.data || []).map(conversation => ({
      ...conversation,
      unread_by_admin: unreadByConversation[conversation.id] || 0,
    }));
    const balancesByCurrency = balanceRows.reduce((totals, balance) => {
      totals[balance.currency_code] = (totals[balance.currency_code] || 0) + Number(balance.balance_minor || 0);
      return totals;
    }, {});
    const customerRows = userRows
      .map(user => ({ id: user.id, email: user.email, name: [user.user_metadata?.first_name, user.user_metadata?.last_name].filter(Boolean).join(' ') || user.email?.split('@')[0] || 'Customer', registeredAt: user.created_at }))
      .sort((a, b) => new Date(b.registeredAt || 0) - new Date(a.registeredAt || 0));

    return NextResponse.json({
      totals: {
        registeredCustomers: userRows.length,
        activeAccounts: activeAccountCount.count ?? 0,
        totalAccounts: accountCount.count ?? 0,
        balancesByCurrency,
        pendingTransfers: pendingTransfers.count ?? 0,
        completedTransfers: completedTransfers.count ?? 0,
        totalTransferActivity: transferCount.count ?? 0,
        pendingSupport: Object.values(unreadByConversation).reduce((total, count) => total + count, 0),
      },
      recentTransactions: transferRows,
      recentTransfers: transferRows,
      recentRegistrations: customerRows.slice(0, 8),
      pendingSupportConversations: openConversations,
    });
  } catch (error) {
    console.error('[SORELO] Admin metrics failed:', error.message);
    return NextResponse.json({ error: 'Unable to load admin metrics. Please try again shortly.' }, { status: 500 });
  }
}
