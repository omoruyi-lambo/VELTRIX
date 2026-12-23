import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';

/**
 * POST /api/admin/accounts/provision-all
 *
 * Provisions financial accounts for ALL registered users who don't have one.
 *
 * Data sources tried in order (most to least reliable):
 *   1. auth.admin.listUsers() — requires service-role key with auth admin scope
 *   2. profiles table — populated by signup trigger (may be empty if trigger didn't run)
 *
 * Safe and idempotent — skips users who already have accounts.
 * Never overwrites existing account numbers.
 */
export async function POST(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    if (auth.role === 'agent') return NextResponse.json({ error: 'Support agents cannot provision accounts' }, { status: 403 });
    const supabase = auth.supabase;

    // ── Step 1: Ensure institution exists ─────────────────────────────────
    let institutionId = null;
    try {
      // Try to find ANY institution
      const { data: inst } = await supabase
        .from('institutions')
        .select('id, slug')
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (inst) {
        institutionId = inst.id;
        console.log('[SORELO] Using institution:', inst.slug, inst.id);
      } else {
        // Create one
        const slugOptions = ['sorelo', 'sorelo-bank', 'default'];
        for (const slug of slugOptions) {
          const { data: newInst, error: instErr } = await supabase
            .from('institutions')
            .insert({ name: 'SORELO', slug, country_code: 'IE', operating_currency: 'EUR', status: 'active' })
            .select('id').single();
          if (!instErr && newInst) {
            institutionId = newInst.id;
            console.log('[SORELO] Created institution with slug:', slug);
            break;
          }
        }
      }
    } catch (e) {
      console.warn('[SORELO] Institution setup failed:', e.message);
    }

    // ── Step 2: Get all registered users ──────────────────────────────────
    const userMap = new Map();

    // Source A: auth.admin.listUsers (most reliable — has all users)
    let authUsersCount = 0;
    try {
      const { data: listData, error: listErr } = await supabase.auth.admin.listUsers({
        page:    1,
        perPage: 1000,
      });
      if (listErr) {
        console.warn('[SORELO] auth.admin.listUsers failed:', listErr.message);
      } else if (listData?.users?.length > 0) {
        authUsersCount = listData.users.length;
        console.log('[SORELO] auth.admin.listUsers:', authUsersCount, 'users');
        listData.users.forEach(u => {
          userMap.set(u.id, {
            id:         u.id,
            email:      u.email || '',
            first_name: u.user_metadata?.first_name || '',
            last_name:  u.user_metadata?.last_name  || '',
          });
        });
      }
    } catch (e) {
      console.warn('[SORELO] auth.admin.listUsers threw:', e.message);
    }

    // Source B: profiles table (supplement — catches anyone auth missed)
    try {
      const { data: profs, error: profErr } = await supabase
        .from('profiles')
        .select('id, first_name, last_name');

      if (profErr) {
        console.warn('[SORELO] profiles query error:', profErr.message);
      } else {
        (profs || []).forEach(p => {
          if (!userMap.has(p.id)) {
            userMap.set(p.id, {
              id:         p.id,
              email:      '',
              first_name: p.first_name || '',
              last_name:  p.last_name  || '',
            });
          }
        });
      }
    } catch (e) {
      console.warn('[SORELO] profiles query threw:', e.message);
    }

    const allUsers = Array.from(userMap.values());
    console.log('[SORELO] Total users to process:', allUsers.length);

    if (allUsers.length === 0) {
      return NextResponse.json({
        created:  0,
        existing: 0,
        total:    0,
        message:  'No users found. The service-role key may not have auth admin permissions, or no users have registered yet.',
        diagnosis: {
          authAdminWorked: authUsersCount > 0,
          authUsersCount,
          institutionId,
          tip: 'Ensure SUPABASE_SERVICE_ROLE_KEY is set in Vercel environment variables and has not expired.',
        },
      });
    }

    // ── Step 3: Find users without accounts ───────────────────────────────
    const { data: existingAccounts, error: existErr } = await supabase
      .from('financial_accounts')
      .select('user_id, account_number, id');

    if (existErr) {
      console.error('[SORELO] Error fetching existing accounts:', existErr.message);
      return NextResponse.json({ error: 'Failed to fetch existing accounts: ' + existErr.message }, { status: 500 });
    }

    const existingUserIds = new Set((existingAccounts || []).map(a => a.user_id));
    const usersWithoutAccounts = allUsers.filter(u => !existingUserIds.has(u.id));
    const existingCount = allUsers.length - usersWithoutAccounts.length;

    console.log('[SORELO] Users needing accounts:', usersWithoutAccounts.length);

    if (usersWithoutAccounts.length === 0) {
      return NextResponse.json({
        created:  0,
        existing: existingCount,
        total:    allUsers.length,
        message:  'All users already have accounts.',
      });
    }

    // ── Step 4: Get highest existing account number ───────────────────────
    const { data: maxRow } = await supabase
      .from('financial_accounts')
      .select('account_number')
      .like('account_number', 'VLX-EUR-%')
      .order('account_number', { ascending: false })
      .limit(1)
      .maybeSingle();

    let nextSeq = 1;
    if (maxRow?.account_number) {
      const parts = maxRow.account_number.split('-');
      const n = parseInt(parts[parts.length - 1], 10);
      if (!isNaN(n)) nextSeq = n + 1;
    }

    // ── Step 5: Provision each user ───────────────────────────────────────
    let created  = 0;
    let skipped  = existingCount;
    const errors = [];

    for (const u of usersWithoutAccounts) {
      try {
        const holderName    = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email?.split('@')[0] || 'Customer';
        const accountNumber = `VLX-EUR-${String(nextSeq).padStart(8, '0')}`;
        nextSeq++;

        const { data: acc, error: accErr } = await supabase
          .from('financial_accounts')
          .insert({
            user_id:           u.id,
            institution_id:    institutionId,
            account_reference: `REF-${u.id.slice(0, 8).toUpperCase()}-EUR`,
            account_number:    accountNumber,
            account_type:      'current',
            currency_code:     'EUR',
            status:            'active',
            display_name:      'EUR Current Account',
            account_holder:    holderName,
            kyc_status:        'pending',
          })
          .select('id')
          .single();

        if (accErr) {
          if (accErr.code === '23505') {
            // Unique violation — another request created it simultaneously
            skipped++;
            nextSeq--; // reuse this sequence number
          } else {
            console.error('[SORELO] Account insert failed for user', u.id, ':', accErr.message);
            errors.push(`${u.email || u.id.slice(0,8)}: ${accErr.message}`);
            nextSeq--; // reuse this sequence number
          }
          continue;
        }

        // Create initial balance
        const { error: balErr } = await supabase
          .from('sim_balances')
          .insert({
            financial_account_id: acc.id,
            user_id:              u.id,
            currency_code:        'EUR',
            // Provisioning creates the account only; it does not invent funds.
            balance_minor:        0,
            is_simulation:        true,
          });

        if (balErr && balErr.code !== '23505') {
          console.warn('[SORELO] Balance insert warning for', u.id, ':', balErr.message);
        }

        created++;
        console.log('[SORELO] Created account', accountNumber, 'for', u.email || u.id.slice(0,8));
      } catch (e) {
        console.error('[SORELO] Exception for user', u.id, ':', e.message);
        errors.push(`${u.email || u.id.slice(0,8)}: ${e.message}`);
      }
    }

    console.log(`[SORELO] provision-all complete: created=${created}, existing=${skipped}, errors=${errors.length}`);

    return NextResponse.json({
      created,
      existing: skipped,
      total:    allUsers.length,
      message:  `${created} accounts created, ${skipped} already existed.`,
      errors:   errors.length > 0 ? errors : undefined,
    });

  } catch (err) {
    console.error('[SORELO] provision-all unhandled error:', err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
