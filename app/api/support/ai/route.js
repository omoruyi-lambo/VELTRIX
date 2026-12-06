import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { getOrCreateConversation, saveMessage, requestHumanHandover } from '@/lib/support/supportService';

/**
 * VELTRIX AI Support Assistant — Server-side API Route
 *
 * OPENAI_API_KEY is a server-only environment variable.
 * It is NEVER sent to the browser. This entire route runs on the server.
 *
 * The AI assistant:
 *   - Answers general banking and VELTRIX platform questions
 *   - Explains services, dashboard navigation and procedures
 *   - Escalates to human agents when needed
 *   - Never modifies financial records, balances or account permissions
 *   - Always identifies itself as an AI assistant
 */

const SYSTEM_PROMPT = `You are the VELTRIX Support Assistant — a helpful, professional AI assistant for VELTRIX, an international digital banking platform.

VELTRIX offers: multi-currency accounts (USD, GBP, EUR, CAD), international transfers, savings accounts, share trading (coming soon), financial planning tools and 24/7 support.

YOUR ROLE:
- Answer general questions about VELTRIX services, the customer dashboard and banking procedures.
- Help customers navigate their account, understand features and find information.
- Explain how to use the VELTRIX platform (login, register, profile, security settings, notifications).
- Provide factual information about VELTRIX features.
- Create or escalate support requests when needed.
- Transfer customers to human agents when you cannot safely resolve an issue.

YOU MUST NEVER:
- Change, approve or simulate account balances, deposits, withdrawals or transfers.
- Approve or execute financial transactions.
- Purchase shares or change investment values.
- Modify customer account permissions or roles.
- Claim a transaction has succeeded without verified system confirmation.
- Promise investment returns or financial gains.
- Provide personalised financial, legal or tax advice.
- Access, reveal or speculate about other customers' data.

IMPORTANT: Always clearly identify yourself as an AI assistant. Never impersonate a human agent.

If a customer asks for help you cannot safely provide — particularly anything involving real money movement, account security concerns or complaints — offer to connect them with a human support agent.

Respond professionally, clearly and concisely. Use plain language. Keep responses under 200 words unless a detailed explanation is genuinely needed.`;

const HANDOVER_TRIGGERS = [
  'human', 'agent', 'person', 'real person', 'speak to someone', 'talk to someone',
  'complaint', 'fraud', 'stolen', 'unauthorised', 'suspicious', 'emergency',
  'escalate', 'manager', 'supervisor', 'not working', 'account locked',
];

function detectHandoverRequest(message) {
  const lower = message.toLowerCase();
  return HANDOVER_TRIGGERS.some(t => lower.includes(t));
}

export async function POST(request) {
  try {
    const apiKey = process.env.OPENAI_API_KEY;

    const supabase    = getSupabaseServiceClient();
    const authHeader  = request.headers.get('authorization') || '';
    const token       = authHeader.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const { message, conversationId: existingConvId, history = [] } = body;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }
    if (message.length > 1000) {
      return NextResponse.json({ error: 'Message too long (max 1000 chars)' }, { status: 400 });
    }

    // Get or create conversation
    const conversation = existingConvId
      ? (await supabase.from('support_conversations').select('*').eq('id', existingConvId).eq('user_id', user.id).single()).data
      : await getOrCreateConversation(user.id, 'AI Support Chat');

    if (!conversation) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });

    // Save customer message
    await saveMessage({
      conversationId: conversation.id,
      senderId:       user.id,
      senderType:     'customer',
      content:        message.trim(),
    });

    // Check if customer wants human handover
    if (detectHandoverRequest(message)) {
      await requestHumanHandover(conversation.id);
      const handoverMsg = await saveMessage({
        conversationId: conversation.id,
        senderId:       null,
        senderType:     'ai',
        content:        "I understand you'd like to speak with a human agent. I've added you to our support queue and an agent will be with you shortly. Your conversation history will be shared with them so you won't need to repeat yourself.",
        metadata:       { type: 'handover_initiated' },
      });
      return NextResponse.json({
        reply:          handoverMsg.content,
        conversationId: conversation.id,
        handover:       true,
        messageId:      handoverMsg.id,
      });
    }

    // No OpenAI key — return a helpful fallback response
    if (!apiKey) {
      const fallback = "Thank you for reaching out to VELTRIX Support. Our AI assistant is currently being configured. In the meantime, please email us at support@veltrix.com or click 'Request Human Agent' and a member of our team will assist you shortly.";
      const fallbackMsg = await saveMessage({
        conversationId: conversation.id,
        senderId:       null,
        senderType:     'ai',
        content:        fallback,
        metadata:       { type: 'fallback', reason: 'api_key_not_configured' },
      });
      return NextResponse.json({
        reply:          fallback,
        conversationId: conversation.id,
        handover:       false,
        messageId:      fallbackMsg.id,
      });
    }

    // Build messages array for OpenAI
    const messages = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...history.slice(-10).map(h => ({
        role:    h.senderType === 'customer' ? 'user' : 'assistant',
        content: h.content,
      })),
      { role: 'user', content: message.trim() },
    ];

    // Call OpenAI API
    const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model:       'gpt-4o-mini',
        messages,
        max_tokens:  400,
        temperature: 0.4,
      }),
    });

    if (!openaiResponse.ok) {
      const errData = await openaiResponse.json().catch(() => ({}));
      console.error('[VELTRIX] OpenAI error:', errData);
      const fallback = "I'm having trouble processing your request right now. Please try again in a moment or click 'Request Human Agent' for immediate assistance.";
      const fbMsg = await saveMessage({ conversationId: conversation.id, senderId: null, senderType: 'ai', content: fallback, metadata: { type: 'openai_error' } });
      return NextResponse.json({ reply: fallback, conversationId: conversation.id, handover: false, messageId: fbMsg.id });
    }

    const openaiData = await openaiResponse.json();
    const aiReply    = openaiData.choices?.[0]?.message?.content?.trim() || "I'm sorry, I couldn't generate a response. Please try again.";

    // Check if AI response itself suggests handover
    const aiSuggestsHandover = aiReply.toLowerCase().includes('human agent') ||
                               aiReply.toLowerCase().includes('support agent') ||
                               aiReply.toLowerCase().includes('connect you with');

    // Save AI reply
    const aiMessage = await saveMessage({
      conversationId: conversation.id,
      senderId:       null,
      senderType:     'ai',
      content:        aiReply,
      metadata:       {
        type:    'ai_response',
        model:   'gpt-4o-mini',
        tokens:  openaiData.usage?.total_tokens || 0,
      },
    });

    if (aiSuggestsHandover) {
      await requestHumanHandover(conversation.id);
    }

    return NextResponse.json({
      reply:          aiReply,
      conversationId: conversation.id,
      handover:       aiSuggestsHandover,
      messageId:      aiMessage.id,
    });
  } catch (err) {
    console.error('[VELTRIX] AI route error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
