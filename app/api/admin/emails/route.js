import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

export async function GET(request) {
  const supabase = getSupabaseServiceClient();
  const token = (request.headers.get('authorization') || '').replace('Bearer ','');
  const { data: auth } = await supabase.auth.getUser(token);
  if (!auth?.user) return NextResponse.json({ error:'Unauthorised' }, { status:401 });

  let authorized = auth.user.email?.toLowerCase() === 'isaiahomoruyi4@gmail.com';
  if (!authorized) {
    const { data: member } = await supabase.from('institution_members').select('role,status')
      .eq('user_id',auth.user.id).eq('status','active')
      .in('role',['admin','operations','compliance','approver']).maybeSingle();
    authorized = Boolean(member);
  }
  if (!authorized) return NextResponse.json({ error:'Forbidden' }, { status:403 });

  const { data, error } = await supabase.from('email_delivery_log').select('*').order('created_at',{ascending:false}).limit(100);
  if (error) return NextResponse.json({ error:error.message }, { status:500 });
  return NextResponse.json({ emails:data || [] });
}
