import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

export async function GET(request, { params }) {
  try {
    const { id } = await params;
    const supabase = getSupabaseServiceClient();
    const token = (request.headers.get('authorization') || '').replace('Bearer ', '');
    const { data: auth } = await supabase.auth.getUser(token);
    if (!auth?.user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { data: transfer, error } = await supabase.from('sim_transfers').select('*').eq('id', id).maybeSingle();
    if (error || !transfer) return NextResponse.json({ error: 'Transfer not found' }, { status: 404 });
    if (transfer.sender_user_id !== auth.user.id && transfer.recipient_user_id !== auth.user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { data: history } = await supabase.from('transfer_status_history')
      .select('previous_status,new_status,change_reason,created_at')
      .eq('transfer_id', id).order('created_at', { ascending: true });

    return NextResponse.json({ transfer, history: history || [] });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
