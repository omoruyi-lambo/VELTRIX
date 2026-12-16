import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import {
  getAdminAccountView,
  requestAdminAdjustment,
  applyAdminAdjustment,
  rejectAdminAdjustment,
  getAdjustmentHistory,
} from '@/lib/db/adminBalanceService';

/** Verify the requesting user is an admin or institution member with elevated role.
 *  Also allows support_agents for read-only operations. */
async function verifyAdmin(supabase, token) {
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return null;

  // Check institution_members (admin/operations/compliance)
  const { data: member } = await supabase
    .from('institution_members')
    .select('role, institution_id, status')
    .eq('user_id', user.id)
    .in('role', ['admin', 'operations', 'approver', 'compliance'])
    .eq('status', 'active')
    .maybeSingle();

  if (member) return { user, role: member.role, institutionId: member.institution_id };

  // Also allow support_agents (read-only — enforced per action below)
  const { data: agent } = await supabase
    .from('support_agents')
    .select('id, is_active')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .maybeSingle();

  if (agent) return { user, role: 'agent', institutionId: null };

  const ownerEmails = (process.env.ADMIN_EMAILS || 'isaiahomoruyi4@gmail.com').split(',').map(value => value.trim().toLowerCase()).filter(Boolean);
  if (ownerEmails.includes(user.email?.toLowerCase())) return { user, role: 'admin', institutionId: null };

  return null;
}

/**
 * GET /api/admin/balance?action=account&accountId=xxx
 * GET /api/admin/balance?action=history&status=pending
 */
export async function GET(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const token    = (request.headers.get('authorization') || '').replace('Bearer ', '');
    const auth     = await verifyAdmin(supabase, token);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');

    if (action === 'account') {
      const accountId = searchParams.get('accountId');
      if (!accountId) return NextResponse.json({ error: 'accountId required' }, { status: 400 });
      const data = await getAdminAccountView(accountId);
      return NextResponse.json({ account: data });
    }

    if (action === 'history') {
      const status = searchParams.get('status') || undefined;
      const limit  = parseInt(searchParams.get('limit') || '100', 10);
      const offset = parseInt(searchParams.get('offset') || '0',  10);
      const data   = await getAdjustmentHistory({ status, limit, offset });
      return NextResponse.json({ adjustments: data });
    }

    return NextResponse.json({ error: 'action must be account or history' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * POST /api/admin/balance
 * Create a balance adjustment request.
 */
export async function POST(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const token    = (request.headers.get('authorization') || '').replace('Bearer ', '');
    const auth     = await verifyAdmin(supabase, token);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    if (auth.role === 'agent') return NextResponse.json({ error: 'Support agents cannot create balance adjustments' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const { financialAccountId, operation, amountMinor, currencyCode, reason, adminRef } = body;

    if (!financialAccountId || !operation || !amountMinor || !currencyCode || !reason) {
      return NextResponse.json({ error: 'financialAccountId, operation, amountMinor, currencyCode, reason are required' }, { status: 400 });
    }

    const result = await requestAdminAdjustment({
      financialAccountId,
      operation,
      amountMinor: parseInt(amountMinor, 10),
      currencyCode,
      reason,
      adminRef: adminRef || null,
      requestedBy: auth.user.id,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    if (err.message.toLowerCase().includes('insufficient')) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/balance
 * Approve or reject a pending adjustment.
 * { adjustmentId, action: 'approve'|'reject', note }
 */
export async function PATCH(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const token    = (request.headers.get('authorization') || '').replace('Bearer ', '');
    const auth     = await verifyAdmin(supabase, token);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    if (auth.role === 'agent') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const { adjustmentId, action, note } = body;

    if (!adjustmentId || !action) {
      return NextResponse.json({ error: 'adjustmentId and action required' }, { status: 400 });
    }

    if (action === 'approve') {
      const result = await applyAdminAdjustment({ adjustmentId, approvedBy: auth.user.id, note });
      return NextResponse.json(result);
    }

    if (action === 'reject') {
      await rejectAdminAdjustment({ adjustmentId, rejectedBy: auth.user.id, reason: note });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'action must be approve or reject' }, { status: 400 });
  } catch (err) {
    if (err.message.toLowerCase().includes('insufficient') || err.message.toLowerCase().includes('requires approval')) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
