import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';

/**
 * POST /api/admin/accounts/provision
 * Admin-only: provision a financial account for a specific user by userId or email.
 * Safe to call multiple times — idempotent.
 * Does NOT require the target user to be logged in.
 */
export async function POST(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    if (auth.role === 'agent') return NextResponse.json({ error: 'Support agents cannot provision accounts' }, { status: 403 });
    const supabase = auth.supabase;

    const body = await request.json().catch(() => ({}));
    const { userId, userEmail } = body;

    if (!userId && !userEmail) {
      return NextResponse.json({ error: 'userId or userEmail required' }, { status: 400 });
    }

    // Resolve target user
    let targetUserId = userId;
    let targetEmail  = userEmail;
    let targetMeta   = {};

    if (!targetUserId && targetEmail) {
      // Look up user by email via auth.users (service role only)
      const { data: users, error: listErr } = await supabase.auth.admin.listUsers({ perPage: 1000 });
      if (listErr) return NextResponse.json({ error: 'Could not list users: ' + listErr.message }, { status: 500 });
      const found = users?.users?.find(u => u.email?.toLowerCase() === targetEmail.toLowerCase());
      if (!found) return NextResponse.json({ error: `No user found with email: ${targetEmail}` }, { status: 404 });
      targetUserId = found.id;
      targetEmail  = found.email;
      targetMeta   = found.user_metadata || {};
    } else {
      // Look up metadata for the userId
      const { data: userData, error: userErr } = await supabase.auth.admin.getUserById(targetUserId);
      if (userErr || !userData?.user) return NextResponse.json({ error: 'User not found' }, { status: 404 });
      targetEmail = userData.user.email;
      targetMeta  = userData.user.user_metadata || {};
    }

    // Check if account already exists
    const { data: existing } = await supabase
      .from('financial_accounts')
      .select('id, account_number, currency_code, status, display_name, account_holder')
      .eq('user_id', targetUserId)
      .maybeSingle();

    if (existing?.account_number) {
      // Ensure balance row exists
      const { data: bal } = await supabase
        .from('sim_balances')
        .select('balance_minor')
        .eq('financial_account_id', existing.id)
        .maybeSingle();

      if (!bal) {
        await supabase.from('sim_balances').insert({
          financial_account_id: existing.id,
          user_id:              targetUserId,
          currency_code:        existing.currency_code,
          // New accounts start with no funds. Credits must come through an
          // authorized adjustment or a supported deposit workflow.
          balance_minor:        0,
          is_simulation:        true,
        });
      }

      return NextResponse.json({
        created:       false,
        message:       'Account already exists',
        accountNumber: existing.account_number,
        account:       existing,
      });
    }

    // Build account number atomically using max+1 with retry
    // Try the RPC function first (if migration was run)
    let accountNumber = null;
    const { data: rpcResult, error: rpcError } = await supabase
      .rpc('provision_account_for_user', { p_user_id: targetUserId });

    if (!rpcError && rpcResult) {
      accountNumber = rpcResult;
      // Fetch the created account
      const { data: newAcc } = await supabase
        .from('financial_accounts')
        .select('id, account_number, currency_code, status, display_name, account_holder')
        .eq('user_id', targetUserId)
        .single();
      return NextResponse.json({ created: true, accountNumber, account: newAcc });
    }

    // Fallback: direct INSERT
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
    accountNumber = `VLX-GBP-${String(nextSeq).padStart(8, '0')}`;

    const holderName = `${targetMeta.first_name || ''} ${targetMeta.last_name || ''}`.trim() ||
                       targetEmail?.split('@')[0] || 'Account Holder';

    // Get or create institution — find any existing one first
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
          .insert({ name:'SORELO', slug:'sorelo', country_code:'GB', operating_currency:'GBP', status:'active' })
          .select('id').single();
        institutionId = newInst?.id || null;
      }
    } catch { /* fall through with null */ }

    const { data: account, error: accErr } = await supabase
      .from('financial_accounts')
      .insert({
        user_id:           targetUserId,
        institution_id:    institutionId,
        account_reference: `REF-${targetUserId.slice(0, 8).toUpperCase()}-GBP`,
        account_number:    accountNumber,
        account_type:      'current',
        currency_code:     'GBP',
        status:            'active',
        display_name:      'GBP Current Account',
        account_holder:    holderName,
        kyc_status:        'pending',
      })
      .select('id, account_number, currency_code, status, display_name, account_holder')
      .single();

    if (accErr) {
      if (accErr.code === '23505') {
        // Race condition — account was just created by another call
        const { data: raceAcc } = await supabase
          .from('financial_accounts')
          .select('id, account_number, currency_code, status')
          .eq('user_id', targetUserId)
          .single();
        return NextResponse.json({ created: false, message: 'Account already exists (race)', accountNumber: raceAcc?.account_number, account: raceAcc });
      }
      return NextResponse.json({ error: accErr.message }, { status: 500 });
    }

    // Create initial balance
    await supabase.from('sim_balances').insert({
      financial_account_id: account.id,
      user_id:              targetUserId,
      currency_code:        'GBP',
      // Provisioning must never invent customer funds.
      balance_minor:        0,
      is_simulation:        true,
    });

    return NextResponse.json({ created: true, accountNumber, account });
  } catch (err) {
    console.error('[SORELO] provision error:', err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
