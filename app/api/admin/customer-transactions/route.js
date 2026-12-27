import { NextResponse } from 'next/server';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';
import { clearCustomerTransactionHistory } from '@/lib/db/customerTransactionHistory';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function customerName(user, profile) {
  return [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim() ||
    [user.user_metadata?.first_name, user.user_metadata?.last_name].filter(Boolean).join(' ').trim() ||
    user.email?.split('@')[0] ||
    'Customer';
}

async function countHiddenRecords(supabase, customerId) {
  const { data, error } = await supabase
    .from('customer_history_hidden_records')
    .select('record_type')
    .eq('customer_user_id', customerId);
  if (error) {
    if (error.code === '42P01' || /does not exist|schema cache/i.test(error.message)) return 0;
    throw new Error(error.message);
  }
  return (data || []).length;
}

/** GET /api/admin/customer-transactions?q= — search customers and their history summary. */
export async function GET(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth || auth.role === 'agent') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const supabase = auth.supabase;
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || '').trim().toLowerCase().slice(0, 120);

    const { data: authData, error: authError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (authError) return NextResponse.json({ error: `Unable to list customers: ${authError.message}` }, { status: 500 });

    const users = authData?.users || [];
    const userIds = users.map(user => user.id);
    const [{ data: profiles, error: profileError }, { data: accounts, error: accountError }] = await Promise.all([
      userIds.length ? supabase.from('profiles').select('id, first_name, last_name, phone').in('id', userIds) : { data: [], error: null },
      userIds.length ? supabase.from('financial_accounts').select('id, user_id, account_number, account_reference, account_type, currency_code, status, account_holder, display_name').in('user_id', userIds) : { data: [], error: null },
    ]);
    if (profileError) return NextResponse.json({ error: profileError.message }, { status: 500 });
    if (accountError) return NextResponse.json({ error: accountError.message }, { status: 500 });

    const profileMap = new Map((profiles || []).map(profile => [profile.id, profile]));
    const accountsByUser = new Map();
    for (const account of accounts || []) {
      if (!accountsByUser.has(account.user_id)) accountsByUser.set(account.user_id, []);
      accountsByUser.get(account.user_id).push(account);
    }

    let customers = users.map(user => {
      const profile = profileMap.get(user.id) || null;
      return {
        id: user.id,
        email: user.email || '',
        name: customerName(user, profile),
        phone: profile?.phone || user.user_metadata?.phone || null,
        accounts: accountsByUser.get(user.id) || [],
      };
    });

    if (q) {
      customers = customers.filter(customer => {
        const accountText = customer.accounts
          .map(account => `${account.account_number || ''} ${account.account_reference || ''} ${account.account_holder || ''}`)
          .join(' ');
        return `${customer.name} ${customer.email} ${accountText}`.toLowerCase().includes(q);
      });
    }

    customers = customers.slice(0, 25);

    const accountsAll = customers.flatMap(customer => customer.accounts);
    const accountIds = accountsAll.map(account => account.id);
    const balances = accountIds.length
      ? await supabase.from('sim_balances').select('financial_account_id, balance_minor, currency_code').in('financial_account_id', accountIds)
      : { data: [], error: null };
    if (balances.error) return NextResponse.json({ error: balances.error.message }, { status: 500 });
    const balanceMap = new Map((balances.data || []).map(row => [row.financial_account_id, row]));

    const summaries = await Promise.all(customers.map(async customer => {
      const accountIdsForCustomer = customer.accounts.map(account => account.id);
      const [transferCount, adjustmentCount, hiddenCount] = await Promise.all([
        supabase.from('sim_transfers').select('id', { count: 'exact', head: true })
          .or(`sender_user_id.eq.${customer.id},recipient_user_id.eq.${customer.id}`),
        accountIdsForCustomer.length
          ? supabase.from('balance_adjustments').select('id', { count: 'exact', head: true })
            .in('financial_account_id', accountIdsForCustomer).eq('status', 'posted')
          : Promise.resolve({ count: 0, error: null }),
        countHiddenRecords(supabase, customer.id),
      ]);
      if (transferCount.error) throw new Error(transferCount.error.message);
      if (adjustmentCount.error) throw new Error(adjustmentCount.error.message);

      const transactionCount = (transferCount.count || 0) + (adjustmentCount.count || 0);
      return {
        ...customer,
        accounts: customer.accounts.map(account => ({
          ...account,
          balanceMinor: balanceMap.get(account.id)?.balance_minor ?? null,
          balanceCurrency: balanceMap.get(account.id)?.currency_code || account.currency_code,
        })),
        transactionCount,
        hiddenCount,
        visibleCount: Math.max(0, transactionCount - hiddenCount),
      };
    }));

    return NextResponse.json({ customers: summaries });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

/** POST /api/admin/customer-transactions — clear a customer's visible history. */
export async function POST(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth || auth.role === 'agent') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const customerId = String(body.customerId || '').trim();
    if (!UUID_PATTERN.test(customerId)) return NextResponse.json({ error: 'A valid customer is required.' }, { status: 400 });
    if (customerId === auth.user.id) return NextResponse.json({ error: 'You cannot clear your own customer transaction history.' }, { status: 400 });

    // Confirm the customer really exists before the operation runs.
    const { data: customer, error: customerError } = await auth.supabase.auth.admin.getUserById(customerId);
    if (customerError || !customer?.user) return NextResponse.json({ error: 'Customer not found.' }, { status: 404 });

    const result = await clearCustomerTransactionHistory({
      actorId: auth.user.id,
      customerId,
      reason: typeof body.reason === 'string' ? body.reason.trim().slice(0, 500) || null : null,
    });

    return NextResponse.json({ result });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
