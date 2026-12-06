import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { getOrCreateConversation, saveMessage } from '@/lib/support/supportService';

/**
 * GET /api/support/conversations
 * Returns the authenticated customer's conversations.
 */
export async function GET(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const authHeader = request.headers.get('authorization') || '';
    const token = authHeader.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { data, error } = await supabase
      .from('support_conversations')
      .select('*, support_agents:assigned_agent_id(display_name, is_available)')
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
 * Create a new conversation or return an existing open one.
 */
export async function POST(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const authHeader = request.headers.get('authorization') || '';
    const token = authHeader.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const subject = (body.subject || 'Support Request').slice(0, 200);

    const conversation = await getOrCreateConversation(user.id, subject);
    return NextResponse.json({ conversation });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
