import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { requestBalanceAdjustment, approveAndPostAdjustment, rejectAdjustment } from '@/lib/db/balanceAdjustments';

async function verifyAdmin(supabase, token) {
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return null;
  const { data: member } = await supabase
    .from('institution_members').select('role, institution_id, status')
    .eq('user_id', user.id).in('role', ['admin','operations','approver','compliance'])
    .eq('status', 'active').maybeSingle();
  if (!member) return null;
  return { user, member };
}

/**
 * GET /api/admin/adjustments?institutionId=xxx&status=pending
 */
export async function GET(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const token    = (request.headers.get('authorization') || '').replace('Bearer ', '');
    const auth     = await verifyAdmin(supabase, token);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { searchParams } = new URL(request.url);
    const institutionId = searchParams.get('institutionId');
    const status        = searchParams.get('status');

    let query = supabase
      .from('balance_adjustments')
      .select(`*, financial_accounts(account_number, account_reference, currency_code)`)
      .order('created_at', { ascending: false });

    if (institutionId) query = query.eq('institution_id', institutionId);
    if (status)        query = query.eq('status', status);

    const { data, error } = await query;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ adjustments: data || [] });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * POST /api/admin/adjustments
 * Request a new balance adjustment (maker step).
 */
export async function POST(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const token    = (request.headers.get('authorization') || '').replace('Bearer ', '');
    const auth     = await verifyAdmin(supabase, token);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const { institutionId, financialAccountId, operation, amountMinor, currencyCode, reason } = body;

    if (!institutionId || !financialAccountId || !operation || !amountMinor || !currencyCode || !reason) {
      return NextResponse.json({ error: 'All fields required: institutionId, financialAccountId, operation, amountMinor, currencyCode, reason' }, { status: 400 });
    }

    const result = await requestBalanceAdjustment({
      institutionId,
      financialAccountId,
      operation,
      amountMinor: parseInt(amountMinor, 10),
      currencyCode,
      reason,
      requestedBy: auth.user.id,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/adjustments
 * Approve or reject an adjustment (checker step).
 */
export async function PATCH(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const token    = (request.headers.get('authorization') || '').replace('Bearer ', '');
    const auth     = await verifyAdmin(supabase, token);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const { adjustmentId, action, note, debitLedgerAccountId, creditLedgerAccountId } = body;

    if (!adjustmentId || !action) {
      return NextResponse.json({ error: 'adjustmentId and action required' }, { status: 400 });
    }

    if (action === 'approve') {
      if (!debitLedgerAccountId || !creditLedgerAccountId) {
        return NextResponse.json({ error: 'debitLedgerAccountId and creditLedgerAccountId required for approval' }, { status: 400 });
      }
      const result = await approveAndPostAdjustment({
        adjustmentId,
        approvedBy:          auth.user.id,
        note,
        debitLedgerAccountId,
        creditLedgerAccountId,
      });
      return NextResponse.json(result);
    }

    if (action === 'reject') {
      await rejectAdjustment({ adjustmentId, rejectedBy: auth.user.id, reason: note });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'action must be "approve" or "reject"' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
