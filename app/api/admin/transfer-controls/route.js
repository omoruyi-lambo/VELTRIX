import { NextResponse } from 'next/server';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';
import { writeAuditLog } from '@/lib/db/auditLog';

const CONTROL_ROLES = new Set(['admin', 'super_admin']);

function canManage(auth) {
  return auth && (auth.source === 'owner' || CONTROL_ROLES.has(auth.role));
}

export async function GET(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!canManage(auth)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    await auth.supabase.rpc('mark_expired_pending_transfers');
    const { data, error } = await auth.supabase
      .from('transfer_processing_controls').select('*').order('updated_at', { ascending: false }).limit(1).maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ controls: data });
  } catch (error) {
    console.error('[SORELO] Transfer controls GET failed:', error.message);
    return NextResponse.json({ error: 'Unable to load transfer processing controls' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!canManage(auth)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const body = await request.json().catch(() => ({}));
    const enabled = Boolean(body.enabled);
    const duration = Number(body.pending_duration_days);
    const processingDuration = Number(body.processing_duration_seconds ?? 8);
    const reason = String(body.customer_facing_reason || body.customer_reason || '').trim();
    const scope = String(body.transfer_scope || 'all');
    if (!Number.isInteger(duration) || duration < 1 || duration > 365) {
      return NextResponse.json({ error: 'Pending duration must be a whole number from 1 to 365 days.' }, { status: 400 });
    }
    if (!Number.isInteger(processingDuration) || processingDuration < 1 || processingDuration > 86400) {
      return NextResponse.json({ error: 'Processing duration must be a whole number from 1 to 86400 seconds.' }, { status: 400 });
    }
    if (!reason || reason.length > 500) return NextResponse.json({ error: 'A customer-facing reason up to 500 characters is required.' }, { status: 400 });
    if (!['all', 'international', 'external', 'internal'].includes(scope)) {
      return NextResponse.json({ error: 'Invalid transfer scope.' }, { status: 400 });
    }
    const { data: before } = await auth.supabase.from('transfer_processing_controls').select('*').order('updated_at', { ascending: false }).limit(1).maybeSingle();
    const { data, error } = await auth.supabase.from('transfer_processing_controls').upsert({
      id: before?.id,
      enabled, pending_duration_days: duration, customer_facing_reason: reason, customer_reason: reason,
      processing_duration_seconds: processingDuration,
      transfer_scope: scope, updated_by: auth.user.id, updated_at: new Date().toISOString(),
    }, { onConflict: 'id' }).select('*').single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await writeAuditLog({
      eventType: enabled ? 'transfer.pending_mode.enabled' : 'transfer.pending_mode.disabled',
      entityType: 'transfer_processing_controls', entityId: data.id, actorId: auth.user.id,
      actorRole: auth.role, source: 'admin',
      description: `Pending transfer mode ${enabled ? 'enabled' : 'disabled'} for ${scope} transfers.`,
      beforeState: before, afterState: data,
    });
    return NextResponse.json({ controls: data });
  } catch (error) {
    console.error('[SORELO] Transfer controls PATCH failed:', error.message);
    return NextResponse.json({ error: 'Unable to save transfer processing controls' }, { status: 500 });
  }
}
