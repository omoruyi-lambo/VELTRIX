import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { updateAccountStatus } from '@/lib/db/accounts';
import { writeAuditLog } from '@/lib/db/auditLog';

async function verifyAdmin(supabase, token) {
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return null;
  const { data: member } = await supabase
    .from('institution_members').select('role, institution_id, status')
    .eq('user_id', user.id).in('role', ['admin','operations','compliance'])
    .eq('status', 'active').maybeSingle();
  if (!member) return null;
  return { user, member };
}

/**
 * GET /api/admin/accounts/[id]
 * Get full account details including notes and limits.
 */
export async function GET(request, { params }) {
  try {
    const supabase = getSupabaseServiceClient();
    const token    = (request.headers.get('authorization') || '').replace('Bearer ', '');
    const auth     = await verifyAdmin(supabase, token);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { data, error } = await supabase
      .from('financial_accounts')
      .select(`
        *,
        account_limits(*),
        account_notes(id, content, note_type, created_at),
        balance_snapshots(available_minor, pending_minor, booked_minor, snapshot_at, source, currency_code)
      `)
      .eq('id', params.id)
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data)  return NextResponse.json({ error: 'Account not found' }, { status: 404 });

    return NextResponse.json({ account: data });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/accounts/[id]
 * Update account status, limits, or display name. Full audit trail.
 */
export async function PATCH(request, { params }) {
  try {
    const supabase = getSupabaseServiceClient();
    const token    = (request.headers.get('authorization') || '').replace('Bearer ', '');
    const auth     = await verifyAdmin(supabase, token);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const { status, displayName, transferLimit, withdrawalLimit, dailyLimit, reason } = body;

    // Fetch current state for audit
    const { data: before } = await supabase
      .from('financial_accounts')
      .select('status, display_name, account_reference, institution_id, account_number')
      .eq('id', params.id)
      .single();

    if (!before) return NextResponse.json({ error: 'Account not found' }, { status: 404 });

    const updates = {};
    if (status)      updates.status       = status;
    if (displayName) updates.display_name = displayName;
    if (transferLimit !== undefined)   updates.transfer_limit_minor   = transferLimit;
    if (withdrawalLimit !== undefined) updates.withdrawal_limit_minor = withdrawalLimit;
    if (dailyLimit !== undefined)      updates.daily_limit_minor      = dailyLimit;

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }

    // Status change uses the existing updateAccountStatus service for full audit
    if (status && status !== before.status) {
      await updateAccountStatus({
        accountId:  params.id,
        newStatus:  status,
        updatedBy:  auth.user.id,
        reason:     reason || 'Admin update',
      });
      delete updates.status;
    }

    if (Object.keys(updates).length > 0) {
      await supabase.from('financial_accounts').update(updates).eq('id', params.id);

      await writeAuditLog({
        institutionId: before.institution_id,
        eventType:     'account.admin_updated',
        entityType:    'financial_account',
        entityId:      params.id,
        actorId:       auth.user.id,
        source:        'admin',
        description:   `Account ${before.account_number || before.account_reference} updated by admin`,
        beforeState:   before,
        afterState:    updates,
      });
    }

    // Update limits in account_limits table if provided
    if (transferLimit !== undefined || withdrawalLimit !== undefined || dailyLimit !== undefined) {
      const limitUpdates = {};
      if (transferLimit !== undefined)   limitUpdates.transfer_daily_minor   = transferLimit;
      if (withdrawalLimit !== undefined) limitUpdates.withdrawal_daily_minor = withdrawalLimit;
      if (dailyLimit !== undefined)      limitUpdates.deposit_daily_minor    = dailyLimit;
      limitUpdates.set_by = auth.user.id;

      await supabase.from('account_limits')
        .upsert({ account_id: params.id, ...limitUpdates,
          currency_code: before.currency_code || 'GBP' },
          { onConflict: 'account_id' });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * POST /api/admin/accounts/[id]/notes
 * Add an internal note to an account. Never visible to customers.
 */
export async function POST(request, { params }) {
  try {
    const supabase = getSupabaseServiceClient();
    const token    = (request.headers.get('authorization') || '').replace('Bearer ', '');
    const auth     = await verifyAdmin(supabase, token);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const { content, noteType = 'general' } = body;
    if (!content?.trim()) return NextResponse.json({ error: 'Note content required' }, { status: 400 });

    const { data, error } = await supabase
      .from('account_notes')
      .insert({ account_id: params.id, author_id: auth.user.id, content: content.trim(), note_type: noteType })
      .select('id').single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await writeAuditLog({
      eventType:   'account.note_added',
      entityType:  'financial_account',
      entityId:    params.id,
      actorId:     auth.user.id,
      source:      'admin',
      description: `Internal note added to account ${params.id}`,
    });

    return NextResponse.json({ noteId: data.id }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
