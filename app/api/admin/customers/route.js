import { NextResponse } from 'next/server';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';

export async function GET(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const supabase = auth.supabase;
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || '').trim().toLowerCase();
    const status = (searchParams.get('status') || 'all').toLowerCase();
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get('pageSize') || '50', 10)));

    const { data: authData, error: authError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (authError) return NextResponse.json({ error: `Unable to list registered users: ${authError.message}` }, { status: 500 });

    const users = authData?.users || [];
    const userIds = users.map(user => user.id);
    const [{ data: profiles }, { data: accounts }] = await Promise.all([
      userIds.length ? supabase.from('profiles').select('id, first_name, last_name, phone, country_code, created_at, updated_at').in('id', userIds) : { data: [] },
      userIds.length ? supabase.from('financial_accounts').select('id, user_id, account_number, account_reference, account_type, currency_code, status, kyc_status, account_holder, display_name, created_at').in('user_id', userIds).order('created_at', { ascending: false }) : { data: [] },
    ]);

    const profileMap = new Map((profiles || []).map(profile => [profile.id, profile]));
    const accountMap = new Map();
    for (const account of accounts || []) {
      if (!accountMap.has(account.user_id)) accountMap.set(account.user_id, []);
      accountMap.get(account.user_id).push(account);
    }

    let customers = users.map(user => {
      const profile = profileMap.get(user.id) || null;
      const linkedAccounts = accountMap.get(user.id) || [];
      const name = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ') ||
        [user.user_metadata?.first_name, user.user_metadata?.last_name].filter(Boolean).join(' ') ||
        user.email?.split('@')[0] || 'Customer';
      const primaryAccount = linkedAccounts[0] || null;
      return {
        id: user.id,
        email: user.email || '',
        name,
        phone: profile?.phone || user.user_metadata?.phone || null,
        countryCode: profile?.country_code || user.user_metadata?.country_code || null,
        registeredAt: user.created_at,
        emailConfirmed: Boolean(user.email_confirmed_at),
        accountStatus: primaryAccount?.status || 'unprovisioned',
        accounts: linkedAccounts,
        primaryAccount,
      };
    });

    if (q) customers = customers.filter(customer => {
      const accountText = customer.accounts.map(account => `${account.account_number || ''} ${account.account_reference || ''} ${account.account_holder || ''}`).join(' ');
      return `${customer.name} ${customer.email} ${accountText}`.toLowerCase().includes(q);
    });

    if (status !== 'all') customers = customers.filter(customer => status === 'unprovisioned'
      ? customer.accounts.length === 0
      : customer.accountStatus === status);

    customers.sort((a, b) => new Date(b.registeredAt || 0) - new Date(a.registeredAt || 0));
    const total = customers.length;
    const start = (page - 1) * pageSize;

    return NextResponse.json({
      customers: customers.slice(start, start + pageSize),
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
