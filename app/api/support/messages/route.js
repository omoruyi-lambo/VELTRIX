import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { saveMessage } from '@/lib/support/supportService';

const MAX_MESSAGE_LENGTH = 2000;

/**
 * GET /api/support/messages?conversationId=xxx
 * Returns messages for a conversation the authenticated user owns.
 */
export async function GET(request) {
  try {
    const supabase    = getSupabaseServiceClient();
    const authHeader  = request.headers.get('authorization') || '';
    const token       = authHeader.replace('Bearer ', '');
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

    const { data, error } = await supabase
      .from('support_messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ messages: data || [] });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * POST /api/support/messages
 * Customer sends a message to an existing conversation.
 */
export async function POST(request) {
  try {
    const supabase    = getSupabaseServiceClient();
    const authHeader  = request.headers.get('authorization') || '';
    const token       = authHeader.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const { conversationId, content } = body;

    if (!conversationId) return NextResponse.json({ error: 'conversationId required' }, { status: 400 });
    if (!content || typeof content !== 'string' || !content.trim()) {
      return NextResponse.json({ error: 'Message content is required' }, { status: 400 });
    }
    if (content.length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json({ error: `Message too long (max ${MAX_MESSAGE_LENGTH} chars)` }, { status: 400 });
    }

    // Verify ownership
    const { data: conv } = await supabase
      .from('support_conversations')
      .select('id, status')
      .eq('id', conversationId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (!conv) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    if (['resolved', 'closed'].includes(conv.status)) {
      return NextResponse.json({ error: 'This conversation is closed' }, { status: 400 });
    }

    const message = await saveMessage({
      conversationId,
      senderId:   user.id,
      senderType: 'customer',
      content:    content.trim(),
    });

    return NextResponse.json({ message });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
