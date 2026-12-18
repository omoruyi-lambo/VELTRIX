import { NextResponse } from 'next/server';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';

export async function GET(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth || auth.role === 'agent') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const { searchParams } = new URL(request.url);
    let query = auth.supabase.from('deposit_requests').select('*').order('created_at', { ascending: false }).limit(500);
    if (searchParams.get('status') && searchParams.get('status') !== 'all') query = query.eq('status', searchParams.get('status'));
    const { data, error } = await query;
    if (error) throw error;
    const ids = [...new Set((data || []).map(row => row.financial_account_id))];
    const { data: accounts } = ids.length ? await auth.supabase.from('financial_accounts').select('id, account_number, account_holder, user_id').in('id', ids) : { data: [] };
    const map = new Map((accounts || []).map(row => [row.id, row]));
    return NextResponse.json({ deposits: (data || []).map(row => ({ ...row, account: map.get(row.financial_account_id) || null })) });
  } catch (error) { return NextResponse.json({ error: error.message }, { status: 500 }); }
}

export async function PATCH(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth || auth.role === 'agent') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const body = await request.json().catch(() => ({}));
    if (!body.requestId || !['approve', 'reject'].includes(body.action)) return NextResponse.json({ error: 'requestId and valid action are required.' }, { status: 400 });
    if (body.action === 'reject' && !body.reason?.trim()) return NextResponse.json({ error: 'A rejection reason is required.' }, { status: 400 });
    if (body.action === 'reject') {
      const { data: requestRow, error: fetchError } = await auth.supabase.from('deposit_requests').select('id, status, reference').eq('id', body.requestId).single();
      if (fetchError || !requestRow) return NextResponse.json({ error: 'Deposit request not found.' }, { status: 404 });
      if (requestRow.status !== 'pending') return NextResponse.json({ error: 'Only pending deposits can be rejected.' }, { status: 409 });
      const { error } = await auth.supabase.from('deposit_requests').update({ status: 'rejected', reviewed_at: new Date().toISOString(), reviewed_by: auth.user.id, rejection_reason: body.reason.trim() }).eq('id', body.requestId).eq('status', 'pending');
      if (error) throw error;
      await auth.supabase.from('audit_logs').insert({ event_type: 'deposit_request.rejected', entity_type: 'deposit_request', entity_id: body.requestId, actor_id: auth.user.id, actor_role: auth.role, source: 'admin', description: `Rejected deposit ${requestRow.reference}`, metadata: { reason: body.reason.trim() } });
      return NextResponse.json({ success: true, status: 'rejected' });
    }
    const { data, error } = await auth.supabase.rpc('approve_deposit_request', { p_request_id: body.requestId, p_reviewer_id: auth.user.id, p_reviewer_authorized: true, p_note: body.note?.trim() || null });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json(data);
  } catch (error) { return NextResponse.json({ error: error.message }, { status: 500 }); }
}
