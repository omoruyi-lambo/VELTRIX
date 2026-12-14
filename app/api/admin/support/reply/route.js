import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';

/**
 * POST /api/admin/support/reply
 * Admin sends a message to a customer conversation.
 * Uses service-role — bypasses RLS safely server-side.
 * Never exposes service key to browser.
 */
export async function POST(request) {
  try {
    const supabase   = getSupabaseServiceClient();
    const authHeader = (request.headers.get('authorization') || '').replace('Bearer ', '').trim();

    const { data: { user }, error: authErr } = await supabase.auth.getUser(authHeader);
    if (authErr || !user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const { conversationId, message, updateStatus } = body;

    if (!conversationId) return NextResponse.json({ error: 'conversationId required' }, { status: 400 });
    if (!message?.trim()) return NextResponse.json({ error: 'message required' }, { status: 400 });
    if (message.length > 2000) return NextResponse.json({ error: 'Message too long' }, { status: 400 });

    // Verify conversation exists
    const { data: conv, error: convErr } = await supabase
      .from('support_conversations')
      .select('id, status, user_id')
      .eq('id', conversationId)
      .single();

    if (convErr || !conv) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });

    // Insert message
    const { data: msg, error: msgErr } = await supabase
      .from('support_messages')
      .insert({
        conversation_id:    conversationId,
        sender_id:          user.id,
        sender_type:        'agent',
        content:            message.trim(),
        content_type:       'text',
        is_read:            false,
        unread_by_customer: true,
        unread_by_admin:    false,
      })
      .select('id, created_at')
      .single();

    if (msgErr) return NextResponse.json({ error: msgErr.message }, { status: 500 });

    // Update conversation
    const statusUpdate = updateStatus || (conv.status === 'closed' ? 'open' : conv.status);
    await supabase
      .from('support_conversations')
      .update({
        last_message_at: new Date().toISOString(),
        status:          statusUpdate === 'pending' ? 'pending' : 'active',
      })
      .eq('id', conversationId);

    return NextResponse.json({ messageId: msg.id, createdAt: msg.created_at });
  } catch (err) {
    console.error('[SORELO] admin/support/reply error:', err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/support/reply
 * Update conversation status or mark messages as read.
 */
export async function PATCH(request) {
  try {
    const supabase   = getSupabaseServiceClient();
    const authHeader = (request.headers.get('authorization') || '').replace('Bearer ', '').trim();

    const { data: { user }, error: authErr } = await supabase.auth.getUser(authHeader);
    if (authErr || !user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const { conversationId, action } = body;

    if (!conversationId) return NextResponse.json({ error: 'conversationId required' }, { status: 400 });

    if (action === 'mark_read') {
      // Mark all customer messages in this conversation as read by admin
      await supabase
        .from('support_messages')
        .update({ unread_by_admin: false })
        .eq('conversation_id', conversationId)
        .eq('sender_type', 'customer');
      return NextResponse.json({ success: true });
    }

    if (action === 'close') {
      await supabase
        .from('support_conversations')
        .update({ status: 'closed' })
        .eq('id', conversationId);
      return NextResponse.json({ success: true });
    }

    if (action === 'reopen') {
      await supabase
        .from('support_conversations')
        .update({ status: 'open' })
        .eq('id', conversationId);
      return NextResponse.json({ success: true });
    }

    if (action === 'pending') {
      await supabase
        .from('support_conversations')
        .update({ status: 'pending' })
        .eq('id', conversationId);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
