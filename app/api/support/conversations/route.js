import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

/**
 * GET /api/support/conversations
 * Returns the authenticated customer's conversations.
 */
export async function GET(request) {
  try {
    const supabase   = getSupabaseServiceClient();
    const token      = (request.headers.get('authorization') || '').replace('Bearer ', '').trim();
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { data, error } = await supabase
      .from('support_conversations')
      .select('id, subject, status, last_message_at, created_at, ai_handled')
      .eq('user_id', user.id)
      .order('last_message_at', { ascending: false });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ conversations: data || [] });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * POST /api/support/conversations
 * Create a new conversation for the authenticated customer.
 */
export async function POST(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const token    = (request.headers.get('authorization') || '').replace('Bearer ', '').trim();
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const subject = (body.subject || 'Support Request').slice(0, 200);

    // Check for existing open conversation
    const { data: existing } = await supabase
      .from('support_conversations')
      .select('id, status')
      .eq('user_id', user.id)
      .in('status', ['open', 'pending', 'active', 'waiting'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing) return NextResponse.json({ conversation: existing, created: false });

    const { data: conv, error: convErr } = await supabase
      .from('support_conversations')
      .insert({
        user_id:         user.id,
        subject,
        status:          'open',
        channel:         'chat',
        ai_handled:      false,
        last_message_at: new Date().toISOString(),
      })
      .select('id, subject, status, last_message_at, created_at')
      .single();

    if (convErr) return NextResponse.json({ error: convErr.message }, { status: 500 });
    return NextResponse.json({ conversation: conv, created: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
