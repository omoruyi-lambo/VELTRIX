import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

async function verifyAdmin(supabase, token) {
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return null;
  if (user.email?.toLowerCase() === 'isaiahomoruyi4@gmail.com') return { user, role: 'admin' };
  const { data: member } = await supabase.from('institution_members').select('role')
    .eq('user_id', user.id).eq('status', 'active').in('role', ['admin','operations','compliance']).maybeSingle();
  return member ? { user, role: member.role } : null;
}

export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const supabase = getSupabaseServiceClient();
    const token = (request.headers.get('authorization') || '').replace('Bearer ', '');
    const auth = await verifyAdmin(supabase, token);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const allowed = ['pending','processing','compliance_review','sent_to_intermediary','received_by_destination','failed','rejected','cancelled','returned'];
    if (['completed', 'rejected', 'cancelled'].includes(body.status)) {
      if (!body.reason?.trim()) return NextResponse.json({ error: 'A reason is required for this pending transfer action' }, { status: 400 });
      const { data, error } = await supabase.rpc('review_pending_sim_transfer', {
        p_transfer_id: id,
        p_actor_id: auth.user.id,
        p_new_status: body.status,
        p_reason: body.reason.trim(),
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, status: data?.status || body.status, transfer: data, isSimulation: true });
    }
    if (!allowed.includes(body.status)) return NextResponse.json({ error: 'Invalid simulation status' }, { status: 400 });
    if (!body.reason?.trim()) return NextResponse.json({ error: 'Status change reason required' }, { status: 400 });

    const { data: transfer, error: fetchError } = await supabase.from('sim_transfers').select('status, sender_user_id, reference').eq('id', id).single();
    if (fetchError || !transfer) return NextResponse.json({ error: 'Transfer not found' }, { status: 404 });
    if (transfer.status === 'completed' || transfer.status === 'reversed') {
      return NextResponse.json({ error: 'Completed or reversed transfers require a reversal, not a direct status change' }, { status: 409 });
    }

    const { error: updateError } = await supabase.from('sim_transfers').update({
      status: body.status,
      rejection_reason: body.status === 'rejected' ? body.reason : null,
    }).eq('id', id);
    if (updateError) return NextResponse.json({ error: updateError.message }, { status: 400 });

    await supabase.from('transfer_status_history').insert({
      transfer_id: id,
      previous_status: transfer.status,
      new_status: body.status,
      changed_by: auth.user.id,
      change_reason: body.reason.trim(),
    });

    const notificationCopy = {
      processing: ['Transfer processing', 'Your transfer is currently being processed.'],
      compliance_review: ['Transfer processing', 'Your transfer is undergoing review.'],
      sent_to_intermediary: ['Transfer processing', 'Your transfer has been submitted for processing.'],
      received_by_destination: ['Transfer processing', 'Your transfer is being processed by the destination network.'],
      failed: ['Transfer failed', 'Your transfer could not be completed.'],
      rejected: ['Transfer rejected', 'Your transfer request was reviewed but could not be approved.'],
      cancelled: ['Transfer cancelled', 'Your transfer has been cancelled.'],
      returned: ['Transfer returned', 'Your transfer was returned for further review.'],
    }[body.status];
    if (notificationCopy) {
      await supabase.from('notifications').insert({
        user_id: transfer.sender_user_id,
        category: 'transaction',
        title: notificationCopy[0],
        body: `${transfer.reference}: ${notificationCopy[1]} ${body.reason.trim()}`,
      });
    }

    return NextResponse.json({ ok: true, previousStatus: transfer.status, status: body.status, isSimulation: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
