import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

/**
 * POST /api/admin/accounts/provision-all
 * Provisions financial accounts for ALL auth users who don't have one.
 * Safe — idempotent, skips users who already have accounts.
 * Uses service-role to list all auth users.
 */
export async function POST(request) {
  try {
    const supabase   = getSupabaseServiceClient();
    const authHeader = (request.headers.get('authorization') || '').replace('Bearer ', '').trim();

    const { data: { user: adminUser }, error: authErr } = await supabase.auth.getUser(authHeader);
    if (authErr || !adminUser) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    // Get or create institution — find any existing one
    let institutionId = null;
    try {
      const { data: inst } = await supabase
        .from('institutions')
        .select('id')
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();
      if (inst) {
        institutionId = inst.id;
      } else {
        const { data: newInst } = await supabase
          .from('institutions')
          .insert({ name: 'SORELO', slug: 'sorelo', country_code: 'GB', operating_currency: 'GBP', status: 'active' })
          .select('id').single();
        institutionId = newInst?.id || null;
      }
    } catch { /* continue without institution */ }

    // List all auth users
    const { data: usersData, error: listErr } = await supabase.auth.admin.listUsers({ perPage: 1000 });
    if (listErr) return NextResponse.json({ error: 'Failed to list users: ' + listErr.message }, { status: 500 });

    const allUsers = usersData?.users || [];

    // Get all existing financial account user_ids
    const { data: existingAccounts } = await supabase
      .from('financial_accounts')
      .select('user_id, account_number, id');

    const existingUserIds = new Set((existingAccounts || []).map(a => a.user_id));

    // Find users without accounts
    const usersWithoutAccounts = allUsers.filter(u => !existingUserIds.has(u.id));

    let created  = 0;
    let existing = allUsers.length - usersWithoutAccounts.length;
    const errors = [];

    // Get highest existing account number
    const { data: maxRow } = await supabase
      .from('financial_accounts')
      .select('account_number')
      .like('account_number', 'VLX-GBP-%')
      .order('account_number', { ascending: false })
      .limit(1)
      .maybeSingle();

    let nextSeq = 1;
    if (maxRow?.account_number) {
      const parts = maxRow.account_number.split('-');
      const n = parseInt(parts[parts.length - 1], 10);
      if (!isNaN(n)) nextSeq = n + 1;
    }

    // Provision each user without an account
    for (const authUser of usersWithoutAccounts) {
      try {
        const meta       = authUser.user_metadata || {};
        const holderName = `${meta.first_name || ''} ${meta.last_name || ''}`.trim() || authUser.email?.split('@')[0] || 'Customer';
        const accountNumber = `VLX-GBP-${String(nextSeq).padStart(8, '0')}`;
        nextSeq++;

        const { data: acc, error: accErr } = await supabase
          .from('financial_accounts')
          .insert({
            user_id:           authUser.id,
            institution_id:    institutionId,
            account_reference: `REF-${authUser.id.slice(0, 8).toUpperCase()}-GBP`,
            account_number:    accountNumber,
            account_type:      'current',
            currency_code:     'GBP',
            status:            'active',
            display_name:      'GBP Current Account',
            account_holder:    holderName,
            kyc_status:        'pending',
          })
          .select('id')
          .single();

        if (accErr) {
          if (accErr.code === '23505') {
            existing++; // race condition — already created
          } else {
            errors.push(`${authUser.email}: ${accErr.message}`);
          }
          continue;
        }

        // Create initial balance
        await supabase.from('sim_balances').insert({
          financial_account_id: acc.id,
          user_id:              authUser.id,
          currency_code:        'GBP',
          balance_minor:        1000000,
          is_simulation:        true,
        });

        created++;
      } catch (e) {
        errors.push(`${authUser.email}: ${e.message}`);
      }
    }

    console.log(`[SORELO] provision-all: created=${created}, existing=${existing}, errors=${errors.length}`);

    return NextResponse.json({
      created,
      existing,
      total:   allUsers.length,
      errors:  errors.length > 0 ? errors : undefined,
    });
  } catch (err) {
    console.error('[SORELO] provision-all error:', err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
