import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { sendSoreloEmail } from '@/lib/email/resendService';
import { securityTemplate } from '@/lib/email/templates';

export async function POST(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const token = (request.headers.get('authorization') || '').replace('Bearer ','');
    const { data: auth, error } = await supabase.auth.getUser(token);
    if (error || !auth?.user?.email) return NextResponse.json({ error:'Unauthorised' }, { status:401 });

    const body = await request.json().catch(() => ({}));
    if (body.event !== 'password_changed') return NextResponse.json({ error:'Unsupported security event.' }, { status:400 });

    const name = [auth.user.user_metadata?.first_name, auth.user.user_metadata?.last_name].filter(Boolean).join(' ');
    const html = securityTemplate({ name, title:'Your SORELO password was changed', message:'Your SORELO account password was changed successfully.', date:new Date().toISOString() });
    const sent = await sendSoreloEmail({ to:auth.user.email, subject:'SORELO security alert: Password changed', html,
      text:'Your SORELO account password was changed successfully. If this was not you, contact security@sorelo.com.', category:'security_password_changed', relatedId:auth.user.id });
    return NextResponse.json(sent);
  } catch (error) {
    return NextResponse.json({ error:error.message }, { status:502 });
  }
}
