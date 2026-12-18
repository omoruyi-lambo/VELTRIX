import { NextResponse } from 'next/server';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';

export async function GET(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth || auth.role === 'agent') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const { searchParams } = new URL(request.url);
    const limit = Math.min(500, Math.max(1, Number.parseInt(searchParams.get('limit') || '200', 10)));
    const [auditLogs, roleChanges, balanceAdjustments] = await Promise.all([
      auth.supabase.from('audit_logs').select('id,event_type,entity_type,entity_id,actor_id,actor_role,source,description,before_state,after_state,metadata,created_at').order('created_at', { ascending: false }).limit(limit),
      auth.supabase.from('admin_role_audit').select('id,acting_user_id,affected_user_id,previous_role,new_role,action,reason,created_at').order('created_at', { ascending: false }).limit(limit),
      auth.supabase.from('balance_adjustments').select('id,reference,operation,amount_minor,currency_code,reason,status,requested_by,posted_by,created_at,posted_at,financial_account_id').order('created_at', { ascending: false }).limit(limit),
    ]);
    for (const result of [auditLogs, roleChanges, balanceAdjustments]) {
      if (result.error) return NextResponse.json({ error: result.error.message }, { status: 500 });
    }

    const events = [
      ...(auditLogs.data || []).map(row => ({ id: `audit:${row.id}`, kind: 'audit', actor: row.actor_id, subject: row.entity_id, event: row.event_type, description: row.description, before: row.before_state, after: row.after_state, createdAt: row.created_at })),
      ...(roleChanges.data || []).map(row => ({ id: `role:${row.id}`, kind: 'admin_role', actor: row.acting_user_id, subject: row.affected_user_id, event: `admin_role.${row.action}`, description: `${row.previous_role || 'customer'} -> ${row.new_role}${row.reason ? `: ${row.reason}` : ''}`, createdAt: row.created_at })),
      ...(balanceAdjustments.data || []).map(row => ({ id: `adjustment:${row.id}`, kind: 'balance_adjustment', actor: row.posted_by || row.requested_by, subject: row.financial_account_id, event: `balance_adjustment.${row.status}`, description: `${row.operation} ${row.amount_minor} ${row.currency_code}: ${row.reason} (${row.reference})`, createdAt: row.posted_at || row.created_at })),
    ].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)).slice(0, limit);

    return NextResponse.json({ events });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
