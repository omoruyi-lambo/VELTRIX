import { NextResponse } from 'next/server';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';

export async function GET(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    await auth.supabase.rpc('mark_expired_pending_transfers');
    const { searchParams } = new URL(request.url);
    const limit = Math.min(500, Math.max(1, parseInt(searchParams.get('limit') || '200', 10)));
    const { data, error } = await auth.supabase
      .from('sim_transfers')
      .select('*')
      .order('initiated_at', { ascending: false })
      .limit(limit);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ transfers: data || [] });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    if (auth.role === 'agent') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    if (!body.transferId) return NextResponse.json({ error: 'transferId required' }, { status: 400 });

    const { error } = await auth.supabase.from('sim_transfers')
      .update({ admin_note: String(body.adminNote || '').trim() || null })
      .eq('id', body.transferId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
