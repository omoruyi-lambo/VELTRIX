import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

/**
 * GET /api/support/messages?conversationId=xxx
 * Returns messages for the customer's own conversation.
 */
export async function GET(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const token    = (request.headers.get('authorization') || '').replace('Bearer ', '').trim();
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const conversationId = searchParams.get('conversationId');
    if (!conversationId) return NextResponse.json({ error: 'conversationId required' }, { status: 400 });

    // Verify ownership
    const { data: conv } = await supabase
      .from('support_conversations')
      .select('id')
      .eq('id', conversationId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (!conv) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });

    const { data: messages, error } = await supabase
      .from('support_messages')
      .select('id, sender_id, sender_type, content, is_read, unread_by_customer, created_at')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // Mark admin messages as read by customer
    await supabase
      .from('support_messages')
      .update({ unread_by_customer: false })
      .eq('conversation_id', conversationId)
      .eq('unread_by_customer', true)
      .eq('sender_type', 'agent');

    return NextResponse.json({ messages: messages || [] });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * POST /api/support/messages
 * Customer sends a message.
 */
export async function POST(request) {
  try {
    const supabase = getSupabaseServiceClient();
    const token    = (request.headers.get('authorization') || '').replace('Bearer ', '').trim();
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const { conversationId, content } = body;

    if (!conversationId) return NextResponse.json({ error: 'conversationId required' }, { status: 400 });
    if (!content?.trim()) return NextResponse.json({ error: 'content required' }, { status: 400 });
    if (content.length > 2000) return NextResponse.json({ error: 'Message too long' }, { status: 400 });

    // Verify ownership
    const { data: conv } = await supabase
      .from('support_conversations')
      .select('id, status, requires_human')
      .eq('id', conversationId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (!conv) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    if (conv.status === 'closed') return NextResponse.json({ error: 'Conversation is closed' }, { status: 400 });

    const { data: msg, error: msgErr } = await supabase
      .from('support_messages')
      .insert({
        conversation_id: conversationId,
        sender_id:       user.id,
        sender_type:     'customer',
        content:         content.trim(),
        content_type:    'text',
        is_read:         false,
        unread_by_admin: true,
        unread_by_customer: false,
      })
      .select('id, sender_type, content, created_at')
      .single();

    if (msgErr) return NextResponse.json({ error: msgErr.message }, { status: 500 });

    // Update conversation
    await supabase
      .from('support_conversations')
      .update({
        last_message_at: new Date().toISOString(),
        status:          conv.requires_human ? 'waiting' : (conv.status === 'pending' ? 'pending' : 'open'),
      })
      .eq('id', conversationId);

    return NextResponse.json({ message: msg });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
