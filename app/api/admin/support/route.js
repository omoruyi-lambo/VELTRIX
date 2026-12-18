import { NextResponse } from 'next/server';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';
import { getConversationMessages } from '@/lib/support/supportService';

/** Admin support reads stay server-side so the browser never queries all customer conversations directly. */
export async function GET(request) {
  try {
    const auth = await verifySoreloAdmin(request);
    if (!auth) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const { searchParams } = new URL(request.url);
    const conversationId = searchParams.get('conversationId');
    if (conversationId) {
      return NextResponse.json({ messages: await getConversationMessages(conversationId) });
    }

    // Keep this query deliberately flat. PostgREST relationship selects can fail when
    // the database has no declared FK relationship, which previously made the whole
    // admin inbox appear empty even though the conversation rows existed.
    let conversationQuery = auth.supabase
      .from('support_conversations')
      .select('id,user_id,subject,status,last_message_at,created_at,ai_handled,requires_human,channel,priority,assigned_agent_id')
      .order('last_message_at', { ascending: false });
    const status = searchParams.get('status');
    if (status && status !== 'all') conversationQuery = conversationQuery.eq('status', status);

    const { data: rawConversations, error: conversationsError } = await conversationQuery;
    if (conversationsError) throw conversationsError;

    const conversations = rawConversations || [];
    const userIds = [...new Set(conversations.map((conversation) => conversation.user_id).filter(Boolean))];
    const profileMap = {};
    if (userIds.length) {
      const { data: profiles, error: profilesError } = await auth.supabase
        .from('profiles')
        .select('id,first_name,last_name')
        .in('id', userIds);
      if (profilesError) throw profilesError;
      (profiles || []).forEach((profile) => { profileMap[profile.id] = profile; });
    }

    const enrichedConversations = conversations.map((conversation) => ({
      ...conversation,
      profiles: profileMap[conversation.user_id] || null,
    }));
    const { count, error } = await auth.supabase
      .from('support_messages')
      .select('id', { count: 'exact', head: true })
      .eq('unread_by_admin', true)
      .eq('sender_type', 'customer');
    if (error) throw error;
    return NextResponse.json({ conversations: enrichedConversations, unreadTotal: count || 0 });
  } catch (error) {
    console.error('[SORELO] Admin support read failed:', error.message);
    return NextResponse.json({ error: 'Unable to load support conversations.' }, { status: 500 });
  }
}
