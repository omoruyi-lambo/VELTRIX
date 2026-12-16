import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { sendSoreloEmail, isValidEmail } from '@/lib/email/resendService';
import { securityTemplate } from '@/lib/email/templates';

async function getAdmin(supabase, token) {
  const { data: auth } = await supabase.auth.getUser(token);
  if (!auth?.user) return null;
  if (auth.user.email?.toLowerCase() === 'isaiahomoruyi4@gmail.com') return auth.user;
  const { data: member } = await supabase.from('institution_members').select('role,status')
    .eq('user_id', auth.user.id).eq('status','active')
    .in('role',['admin','operations','compliance','approver']).maybeSingle();
  return member ? auth.user : null;
}

export async function POST(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const token = (request.headers.get('authorization') || '').replace('Bearer ','');
    const admin = await getAdmin(supabase, token);
    if (!admin) return NextResponse.json({ error:'Forbidden' }, { status:403 });

    const body = await request.json().catch(() => ({}));
    const recipient = String(body.email || '').trim().toLowerCase();
    if (!isValidEmail(recipient)) return NextResponse.json({ error:'A valid recipient email is required.' }, { status:400 });

    const title = String(body.subject || 'Important SORELO account notification').slice(0,200);
    const message = String(body.message || '').trim().slice(0,5000);
    if (!message) return NextResponse.json({ error:'Message is required.' }, { status:400 });

    const html = securityTemplate({ name: body.name, title, message, date: new Date().toISOString() });
    const sent = await sendSoreloEmail({ to: recipient, subject:title, html,
      text:`${title}\n\n${message}\n\nSORELO support: support@sorelo.com`, category:'admin_notification' });
    return NextResponse.json(sent);
  } catch (error) {
    return NextResponse.json({ error:error.message }, { status:502 });
  }
}
