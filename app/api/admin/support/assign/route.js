import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { assignConversation } from '@/lib/support/supportService';

/**
 * POST /api/admin/support/assign
 * Assigns a conversation to a support agent.
 * Only accessible by authenticated support agents.
 * Support agents do NOT receive financial admin permissions.
 */
export async function POST(request) {
  try {
    const supabase   = getSupabaseServiceClient();
    const authHeader = request.headers.get('authorization') || '';
    const token      = authHeader.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    // Verify the requesting user is a support agent
    const { data: agent } = await supabase
      .from('support_agents')
      .select('id, is_active')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!agent || !agent.is_active) {
      return NextResponse.json({ error: 'Forbidden: not an active support agent' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const { conversationId, agentId } = body;

    if (!conversationId || !agentId) {
      return NextResponse.json({ error: 'conversationId and agentId are required' }, { status: 400 });
    }

    await assignConversation(conversationId, agentId, user.id);
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
