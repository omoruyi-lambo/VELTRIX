import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { requestHumanHandover } from '@/lib/support/supportService';

/**
 * POST /api/support/handover
 * Explicitly request human agent for a conversation.
 */
export async function POST(request) {
  try {
    const supabase   = getSupabaseServiceClient();
    const authHeader = request.headers.get('authorization') || '';
    const token      = authHeader.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const { conversationId } = body;
    if (!conversationId) return NextResponse.json({ error: 'conversationId required' }, { status: 400 });

    // Verify ownership
    const { data: conv } = await supabase
      .from('support_conversations')
      .select('id, status, requires_human')
      .eq('id', conversationId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (!conv) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    if (conv.requires_human) return NextResponse.json({ message: 'Already in human queue' });

    await requestHumanHandover(conversationId);
    return NextResponse.json({ success: true, message: 'Added to human agent queue' });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
