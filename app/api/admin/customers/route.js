import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { searchCustomers } from '@/lib/db/adminBalanceService';

async function verifyAdmin(supabase, token) {
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return null;
  const { data: member } = await supabase
    .from('institution_members').select('role').eq('user_id', user.id)
    .in('role', ['admin','operations','approver','compliance']).eq('status','active').maybeSingle();
  if (member) return { user };
  const { data: agent } = await supabase
    .from('support_agents').select('id').eq('user_id', user.id).eq('is_active', true).maybeSingle();
  if (agent) return { user };
  return null;
}

/**
 * GET /api/admin/customers?q=john
 * Search customer accounts by name or account number.
 */
export async function GET(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const token    = (request.headers.get('authorization') || '').replace('Bearer ', '');
    const auth     = await verifyAdmin(supabase, token);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q') || '';
    if (!q.trim()) return NextResponse.json({ customers: [] });

    const customers = await searchCustomers(q);
    return NextResponse.json({ customers });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
