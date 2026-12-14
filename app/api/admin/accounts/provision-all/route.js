import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

/**
 * POST /api/admin/accounts/provision-all
 *
 * Sources users from the `profiles` table (populated by Supabase signup trigger).
 * Does NOT require auth.admin.listUsers() — works without service-role admin scope.
 *
 * Also attempts auth.admin.listUsers() as a secondary source to catch users
 * whose profiles were not yet created by the trigger.
 *
 * Safe and idempotent — skips users who already have accounts.
 */
export async function POST(request) {
  try {
    const supabase   = getSupabaseServiceClient();
    const authHeader = (request.headers.get('authorization') || '').replace('Bearer ', '').trim();

    const { data: { user: adminUser }, error: authErr } = await supabase.auth.getUser(authHeader);
    if (authErr || !adminUser) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    // Get or create institution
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
    } catch (e) {
      console.warn('[SORELO] institution lookup failed:', e.message);
    }

    // ── Source 1: profiles table (most reliable — no admin scope needed) ──
    const { data: allProfiles, error: profErr } = await supabase
      .from('profiles')
      .select('id, first_name, last_name');

    if (profErr) {
      console.error('[SORELO] profiles query error:', profErr.message);
    }

    // ── Source 2: auth.admin.listUsers (requires service-role admin scope) ──
    let adminUsers = [];
    try {
      const { data: listData, error: listErr } = await supabase.auth.admin.listUsers({ perPage: 1000 });
      if (!listErr && listData?.users) {
        adminUsers = listData.users;
        console.log('[SORELO] auth.admin.listUsers returned:', adminUsers.length, 'users');
      } else if (listErr) {
        console.warn('[SORELO] auth.admin.listUsers failed (service-role key may lack admin scope):', listErr.message);
      }
    } catch (e) {
      console.warn('[SORELO] auth.admin.listUsers threw:', e.message);
    }

    // Build unified user list — merge profiles + auth users by ID
    const userMap = new Map();

    (allProfiles || []).forEach(p => {
      userMap.set(p.id, { id: p.id, email: null, first_name: p.first_name, last_name: p.last_name });
    });

    adminUsers.forEach(u => {
      const existing = userMap.get(u.id) || {};
      userMap.set(u.id, {
        id:         u.id,
        email:      u.email,
        first_name: existing.first_name || u.user_metadata?.first_name || '',
        last_name:  existing.last_name  || u.user_metadata?.last_name  || '',
      });
    });

    const allUsers = Array.from(userMap.values());
    console.log('[SORELO] provision-all total users found:', allUsers.length);

    if (allUsers.length === 0) {
      return NextResponse.json({
        created:  0,
        existing: 0,
        total:    0,
        message:  'No users found in profiles table or auth.users. Ensure migrations have been run and customers have registered.',
        diagnosis: {
          profilesTableRows: (allProfiles || []).length,
          profilesError:     profErr?.message || null,
          adminListUsers:    adminUsers.length,
        },
      });
    }

    // Get all existing financial account user_ids
    const { data: existingAccounts } = await supabase
      .from('financial_accounts')
      .select('user_id, account_number, id');

    const existingUserIds = new Set((existingAccounts || []).map(a => a.user_id));

    const usersWithoutAccounts = allUsers.filter(u => !existingUserIds.has(u.id));

    let created  = 0;
    let existing = allUsers.length - usersWithoutAccounts.length;
    const errors = [];

    // Get highest existing account number for sequential generation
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

    for (const u of usersWithoutAccounts) {
      try {
        const holderName    = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email?.split('@')[0] || 'Customer';
        const accountNumber = `VLX-GBP-${String(nextSeq).padStart(8, '0')}`;
        nextSeq++;

        const { data: acc, error: accErr } = await supabase
          .from('financial_accounts')
          .insert({
            user_id:           u.id,
            institution_id:    institutionId,
            account_reference: `REF-${u.id.slice(0, 8).toUpperCase()}-GBP`,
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
            existing++;
          } else {
            console.error('[SORELO] insert error for user', u.id, ':', accErr.message);
            errors.push(`${u.email || u.id}: ${accErr.message}`);
          }
          continue;
        }

        // Create initial balance
        await supabase.from('sim_balances').insert({
          financial_account_id: acc.id,
          user_id:              u.id,
          currency_code:        'GBP',
          balance_minor:        1000000,
          is_simulation:        true,
        });

        created++;
      } catch (e) {
        errors.push(`${u.email || u.id}: ${e.message}`);
      }
    }

    console.log(`[SORELO] provision-all done: created=${created}, existing=${existing}, errors=${errors.length}`);

    return NextResponse.json({
      created,
      existing,
      total:  allUsers.length,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (err) {
    console.error('[SORELO] provision-all error:', err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
