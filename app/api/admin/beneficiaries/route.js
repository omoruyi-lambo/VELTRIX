import { NextResponse } from 'next/server';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';

export async function GET(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth || auth.role === 'agent') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const { searchParams } = new URL(request.url);
    const query = (searchParams.get('q') || '').trim().toLowerCase();
    const { data: beneficiaries, error } = await auth.supabase.from('beneficiaries')
      .select('id,user_id,nickname,recipient_name,recipient_type,bank_name,account_number,iban,bic,currency_code,country_code,is_active,created_at')
      .order('created_at', { ascending: false }).limit(1000);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const { data: users, error: usersError } = await auth.supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (usersError) return NextResponse.json({ error: usersError.message }, { status: 500 });
    const emailById = new Map((users?.users || []).map(user => [user.id, user.email || '']));
    const rows = (beneficiaries || []).map(item => ({ ...item, customerEmail: emailById.get(item.user_id) || '' }));
    const filtered = query ? rows.filter(item => `${item.nickname} ${item.recipient_name} ${item.bank_name || ''} ${item.customerEmail} ${item.country_code || ''}`.toLowerCase().includes(query)) : rows;
    return NextResponse.json({ beneficiaries: filtered });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
