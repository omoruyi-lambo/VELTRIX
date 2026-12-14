import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

/**
 * GET /api/admin/accounts/diagnose
 * Returns a full database state diagnosis to help debug missing customers.
 * Visit this URL in production to see exactly what's in the database.
 */
export async function GET(request) {
  try {
    const supabase   = getSupabaseServiceClient();
    const authHeader = (request.headers.get('authorization') || '').replace('Bearer ', '').trim();

    const { data: { user }, error: authErr } = await supabase.auth.getUser(authHeader);
    if (authErr || !user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    // 1. Count profiles
    const { count: profileCount, data: profiles } = await supabase
      .from('profiles')
      .select('id, first_name, last_name', { count: 'exact' })
      .limit(20);

    // 2. Count financial_accounts
    const { count: accountCount, data: accounts } = await supabase
      .from('financial_accounts')
      .select('id, user_id, account_number, status', { count: 'exact' })
      .limit(20);

    // 3. Count institutions
    const { data: institutions } = await supabase
      .from('institutions')
      .select('id, name, slug, status');

    // 4. Try auth.admin.listUsers
    let authUsers = [];
    let authUserCount = 0;
    let authAdminError = null;
    try {
      const { data: listData, error: listErr } = await supabase.auth.admin.listUsers({ perPage: 100 });
      if (listErr) {
        authAdminError = listErr.message;
      } else {
        authUsers     = (listData?.users || []).map(u => ({ id: u.id, email: u.email, confirmed: !!u.email_confirmed_at }));
        authUserCount = authUsers.length;
      }
    } catch (e) {
      authAdminError = e.message;
    }

    // 5. Find users without accounts
    const accountUserIds = new Set((accounts || []).map(a => a.user_id));
    const usersWithoutAccounts = authUsers.filter(u => !accountUserIds.has(u.id));

    // 6. Check service role key scope
    const serviceKeySet = !!process.env.SUPABASE_SERVICE_ROLE_KEY;

    return NextResponse.json({
      serviceRoleKeySet:     serviceKeySet,
      supabaseUrl:           process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '').slice(0, 50) + '…',
      profiles: {
        count: profileCount || (profiles?.length ?? 0),
        sample: (profiles || []).slice(0, 5).map(p => ({ id: p.id.slice(0,8), name: `${p.first_name||''} ${p.last_name||''}`.trim() })),
      },
      financialAccounts: {
        count: accountCount || (accounts?.length ?? 0),
        sample: (accounts || []).slice(0, 5).map(a => ({ id: a.id.slice(0,8), userId: a.user_id?.slice(0,8), accountNumber: a.account_number, status: a.status })),
      },
      institutions: {
        count: (institutions || []).length,
        records: institutions || [],
      },
      authAdmin: {
        worked:    authAdminError === null,
        error:     authAdminError,
        userCount: authUserCount,
        users:     authUsers.slice(0, 10).map(u => ({ id: u.id.slice(0,8), email: u.email, confirmed: u.confirmed })),
      },
      usersWithoutAccounts: {
        count: usersWithoutAccounts.length,
        users: usersWithoutAccounts.slice(0, 10).map(u => ({ id: u.id.slice(0,8), email: u.email })),
      },
      recommendation: usersWithoutAccounts.length > 0
        ? `Click "Provision All Users" to create ${usersWithoutAccounts.length} missing account(s).`
        : profileCount === 0 && authAdminError
        ? 'SUPABASE_SERVICE_ROLE_KEY may not have auth admin permissions. Add it to Vercel env vars and redeploy.'
        : 'All registered users appear to have accounts.',
    });

  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
