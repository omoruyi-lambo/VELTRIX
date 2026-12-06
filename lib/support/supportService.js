/**
 * VELTRIX — Support Service
 * Server-side only. Used by API routes.
 */
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { generateReference } from '@/lib/db/idempotency';

/**
 * Create or return an existing open conversation for a user.
 */
export async function getOrCreateConversation(userId, subject = 'Support Request') {
  const supabase = getSupabaseServiceClient();

  // Check for an existing open conversation
  const { data: existing } = await supabase
    .from('support_conversations')
    .select('*')
    .eq('user_id', userId)
    .in('status', ['open', 'waiting', 'active'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing) return existing;

  const { data, error } = await supabase
    .from('support_conversations')
    .insert({ user_id: userId, subject, status: 'open', channel: 'ai', ai_handled: true })
    .select('*')
    .single();

  if (error) throw new Error(`Failed to create conversation: ${error.message}`);
  return data;
}

/**
 * Save a message to a conversation.
 */
export async function saveMessage({ conversationId, senderId, senderType, content, metadata = {} }) {
  const supabase = getSupabaseServiceClient();

  const { data, error } = await supabase
    .from('support_messages')
    .insert({ conversation_id: conversationId, sender_id: senderId, sender_type: senderType, content, metadata })
    .select('*')
    .single();

  if (error) throw new Error(`Failed to save message: ${error.message}`);

  // Update last_message_at on conversation
  await supabase
    .from('support_conversations')
    .update({ last_message_at: new Date().toISOString() })
    .eq('id', conversationId);

  return data;
}

/**
 * Request human handover — marks conversation as requiring human agent.
 */
export async function requestHumanHandover(conversationId) {
  const supabase = getSupabaseServiceClient();

  const { error } = await supabase
    .from('support_conversations')
    .update({ requires_human: true, status: 'waiting', ai_handled: false })
    .eq('id', conversationId);

  if (error) throw new Error(`Handover request failed: ${error.message}`);

  // Add system message
  await supabase.from('support_messages').insert({
    conversation_id: conversationId,
    sender_type:     'system',
    content:         'You have been added to the queue for a human support agent. An agent will join shortly.',
    metadata:        { type: 'handover_requested' },
  });
}

/**
 * Get all conversations for the agent dashboard.
 */
export async function getAllConversations(status = null) {
  const supabase = getSupabaseServiceClient();

  let query = supabase
    .from('support_conversations')
    .select(`
      *,
      profiles:user_id (first_name, last_name),
      support_agents:assigned_agent_id (display_name)
    `)
    .order('last_message_at', { ascending: false });

  if (status) query = query.eq('status', status);

  const { data, error } = await query;
  if (error) throw new Error(`Failed to fetch conversations: ${error.message}`);
  return data || [];
}

/**
 * Get messages for a conversation (agent view — includes all messages).
 */
export async function getConversationMessages(conversationId) {
  const supabase = getSupabaseServiceClient();

  const { data, error } = await supabase
    .from('support_messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });

  if (error) throw new Error(`Failed to fetch messages: ${error.message}`);
  return data || [];
}

/**
 * Assign a conversation to an agent.
 */
export async function assignConversation(conversationId, agentId, assignedBy) {
  const supabase = getSupabaseServiceClient();

  await supabase.from('support_conversations')
    .update({ assigned_agent_id: agentId, status: 'active' })
    .eq('id', conversationId);

  await supabase.from('support_assignments')
    .insert({ conversation_id: conversationId, agent_id: agentId, assigned_by: assignedBy });

  await supabase.from('support_messages').insert({
    conversation_id: conversationId,
    sender_type:     'system',
    content:         'A support agent has joined the conversation.',
    metadata:        { type: 'agent_assigned', agent_id: agentId },
  });
}

/**
 * Create a support ticket.
 */
export async function createSupportTicket({ userId, conversationId, category, subject, description, priority = 'normal' }) {
  const supabase = getSupabaseServiceClient();
  const reference = generateReference('TKT');

  const { data, error } = await supabase
    .from('support_tickets')
    .insert({ user_id: userId, conversation_id: conversationId, reference, category, subject, description, priority })
    .select('*')
    .single();

  if (error) throw new Error(`Failed to create ticket: ${error.message}`);
  return data;
}

/**
 * Resolve a conversation.
 */
export async function resolveConversation(conversationId, resolvedBy) {
  const supabase = getSupabaseServiceClient();

  await supabase.from('support_conversations')
    .update({ status: 'resolved', resolved_at: new Date().toISOString() })
    .eq('id', conversationId);

  await supabase.from('support_messages').insert({
    conversation_id: conversationId,
    sender_id:       resolvedBy,
    sender_type:     'system',
    content:         'This conversation has been marked as resolved. Thank you for contacting VELTRIX Support.',
    metadata:        { type: 'resolved' },
  });
}
