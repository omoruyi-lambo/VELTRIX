import { NextResponse } from 'next/server';
import { verifySoreloAdmin } from '@/lib/adminAuthorization';
import { getAllConversations, getConversationMessages } from '@/lib/support/supportService';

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

    const conversations = await getAllConversations(searchParams.get('status') || null);
    const { count, error } = await auth.supabase
      .from('support_messages')
      .select('id', { count: 'exact', head: true })
      .eq('unread_by_admin', true)
      .eq('sender_type', 'customer');
    if (error) throw error;
    return NextResponse.json({ conversations, unreadTotal: count || 0 });
  } catch (error) {
    console.error('[SORELO] Admin support read failed:', error.message);
    return NextResponse.json({ error: 'Unable to load support conversations.' }, { status: 500 });
  }
}
