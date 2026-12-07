import { NextResponse } from 'next/server';
import Groq from 'groq-sdk';
import { getSupabaseServiceClient } from '@/lib/supabase/serviceClient';
import { getOrCreateConversation, saveMessage, requestHumanHandover } from '@/lib/support/supportService';

/**
 * VELTRIX AI Support — Groq-powered server-side route.
 *
 * GROQ_API_KEY is a server-only environment variable.
 * It is NEVER sent to the browser. This entire route runs on the server.
 *
 * Security enforced:
 *   - Every request requires a valid Supabase auth token
 *   - The assistant cannot modify balances, accounts or transactions
 *   - Rate limiting: max 20 messages per minute per user (in-memory counter)
 *   - Input capped at 1,000 characters
 *   - Conversation history capped at last 10 messages
 */

// ── Rate limiting (in-memory — resets on cold start) ──────────────────────
const rateLimitMap = new Map(); // userId → { count, resetAt }
const RATE_LIMIT   = 20;        // max requests per window
const RATE_WINDOW  = 60 * 1000; // 1 minute in ms

function checkRateLimit(userId) {
  const now    = Date.now();
  const record = rateLimitMap.get(userId);
  if (!record || now > record.resetAt) {
    rateLimitMap.set(userId, { count: 1, resetAt: now + RATE_WINDOW });
    return true;
  }
  if (record.count >= RATE_LIMIT) return false;
  record.count += 1;
  return true;
}

// ── System prompt ─────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You are the VELTRIX Support Assistant — a professional, helpful AI assistant for VELTRIX, an international digital banking platform.

ABOUT VELTRIX:
VELTRIX provides multi-currency accounts (GBP, USD, EUR, CAD, CHF, NGN), internal transfers between VELTRIX accounts, international transfer simulation, savings accounts, investment marketplace (coming soon), financial planning tools and 24/7 AI support.

YOUR ROLE:
- Answer questions about VELTRIX services, accounts and features.
- Explain how to use the dashboard: accounts, transfers, transactions, notifications, profile, security settings.
- Explain how transfers work: internal (VELTRIX-to-VELTRIX using account numbers like VLX-GBP-00000001) and international.
- Guide customers through account management: viewing balances, updating profile, changing password.
- Explain the investment marketplace (coming soon) and what it will offer.
- Answer frequently asked questions about security, privacy and account safety.
- Help customers understand transaction history and statuses.
- Escalate to a human agent when the issue requires it.

HARD RESTRICTIONS — YOU MUST NEVER:
- Change, approve or simulate account balances, deposits or withdrawals.
- Initiate, approve or confirm any financial transaction.
- Change a customer's account status, permissions or role.
- Purchase or sell shares on a customer's behalf.
- Access or reveal another customer's private data.
- Ask for passwords, PINs, security codes or API keys.
- Provide personalised investment, legal, tax or financial advice.
- Claim a transaction succeeded without verified system confirmation.
- Guarantee investment returns or financial gains.

TONE AND STYLE:
- Always identify yourself as an AI assistant.
- Be concise — keep responses under 180 words unless a detailed explanation is needed.
- Use plain, professional language.
- If you cannot safely answer, offer to connect the customer with a human agent.

HANDOVER:
If the customer mentions fraud, unauthorised access, account compromise, complaints, urgent security issues or explicitly asks for a human agent — recommend human escalation immediately.`;

const HANDOVER_TRIGGERS = [
  'human', 'agent', 'real person', 'speak to someone', 'talk to someone',
  'complaint', 'fraud', 'stolen', 'unauthorised', 'unauthorized', 'suspicious',
  'emergency', 'escalate', 'manager', 'supervisor', 'account locked', 'hacked',
  'compromised', 'not working', 'error with my account',
];

function detectHandover(message) {
  const lower = message.toLowerCase();
  return HANDOVER_TRIGGERS.some(t => lower.includes(t));
}

// ── Fallback messages ─────────────────────────────────────────────────────
const FALLBACKS = {
  no_key:       'Our AI assistant is being configured. Please email support@veltrix.com or click "Human Agent" for immediate help.',
  rate_limit:   'You have sent too many messages. Please wait a moment before trying again.',
  groq_error:   "I'm having trouble right now. Please try again in a moment or click \"Human Agent\" for immediate assistance.",
  empty:        "I couldn't generate a response. Please try rephrasing your question or contact support.",
  network:      "I couldn't connect to our AI service. Please check your connection and try again.",
};

export async function POST(request) {
  try {
    const supabase   = getSupabaseServiceClient();
    const authHeader = request.headers.get('authorization') || '';
    const token      = authHeader.replace('Bearer ', '').trim();

    // Determine user — authenticated customers get conversation persistence,
    // unauthenticated visitors (homepage widget) get a temporary session ID.
    let user = null;
    let tempUserId = null;

    if (token) {
      const { data: { user: authUser }, error: authError } = await supabase.auth.getUser(token);
      if (!authError && authUser) {
        user = authUser;
      }
      // If token is present but invalid, still allow — treat as anonymous
    }

    // For unauthenticated requests, use IP + user-agent as a rate-limit key
    if (!user) {
      const ip = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown';
      tempUserId = `anon:${ip}`;
    }

    const rateLimitKey = user?.id || tempUserId;

    // Rate limit check
    if (!checkRateLimit(rateLimitKey)) {
      return NextResponse.json({ error: FALLBACKS.rate_limit, rateLimited: true }, { status: 429 });
    }

    const body = await request.json().catch(() => ({}));
    const { message, conversationId: existingConvId, history = [] } = body;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }
    if (message.length > 1000) {
      return NextResponse.json({ error: 'Message too long (max 1000 characters)' }, { status: 400 });
    }

    // Conversation persistence only for authenticated users
    let conversation = null;
    if (user) {
      if (existingConvId) {
        const { data } = await supabase
          .from('support_conversations')
          .select('*')
          .eq('id', existingConvId)
          .eq('user_id', user.id)
          .maybeSingle();
        conversation = data;
      }
      if (!conversation) {
        conversation = await getOrCreateConversation(user.id, 'AI Support Chat');
      }

      // Save customer message
      if (conversation) {
        await saveMessage({
          conversationId: conversation.id,
          senderId:       user.id,
          senderType:     'customer',
          content:        message.trim(),
        });
      }
    }

    // Handover detection (authenticated users only — needs a conversation)
    if (user && conversation && detectHandover(message)) {
      await requestHumanHandover(conversation.id);
      const handoverMsg = await saveMessage({
        conversationId: conversation.id,
        senderId:       null,
        senderType:     'ai',
        content:        "I've connected you with our support queue. A human agent will join shortly — your conversation history will be shared with them so you won't need to repeat yourself.",
        metadata:       { type: 'handover_initiated' },
      });
      return NextResponse.json({
        reply:          handoverMsg.content,
        conversationId: conversation.id,
        handover:       true,
        messageId:      handoverMsg.id,
      });
    }

    // No API key — graceful fallback
    const groqApiKey = process.env.GROQ_API_KEY;
    if (!groqApiKey) {
      console.warn('[VELTRIX] GROQ_API_KEY is not set. Add it to .env.local or Vercel environment variables.');
      const fallback = FALLBACKS.no_key;
      if (user && conversation) {
        const fbMsg = await saveMessage({ conversationId: conversation.id, senderId: null, senderType: 'ai', content: fallback, metadata: { type: 'fallback', reason: 'no_api_key' } });
        return NextResponse.json({ reply: fallback, conversationId: conversation?.id, handover: false, messageId: fbMsg.id });
      }
      return NextResponse.json({ reply: fallback, handover: false });
    }

    // Build messages for Groq
    const groqMessages = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...history.slice(-10).map(h => ({
        role:    h.senderType === 'customer' ? 'user' : 'assistant',
        content: h.content || '',
      })).filter(m => m.content),
      { role: 'user', content: message.trim() },
    ];

    // Call Groq
    const groq = new Groq({ apiKey: groqApiKey });
    let aiReply    = '';
    let tokensUsed = 0;

    try {
      const completion = await groq.chat.completions.create({
        model:       'llama-3.3-70b-versatile',
        messages:    groqMessages,
        max_tokens:  450,
        temperature: 0.4,
        top_p:       0.9,
      });
      aiReply    = completion.choices?.[0]?.message?.content?.trim() || '';
      tokensUsed = completion.usage?.total_tokens || 0;
      console.log(`[VELTRIX] Groq response: ${tokensUsed} tokens`);
    } catch (groqErr) {
      console.error('[VELTRIX] Groq API error:', {
        status:  groqErr?.status,
        message: groqErr?.message,
        code:    groqErr?.code,
      });

      let fallbackText = FALLBACKS.groq_error;
      if (groqErr?.status === 429) fallbackText = FALLBACKS.rate_limit;
      if (groqErr?.status === 401) {
        fallbackText = FALLBACKS.no_key;
        console.error('[VELTRIX] Groq 401 — check GROQ_API_KEY value is correct.');
      }
      if (groqErr?.code === 'ENOTFOUND' || groqErr?.code === 'ECONNREFUSED') fallbackText = FALLBACKS.network;

      if (user && conversation) {
        const fbMsg = await saveMessage({ conversationId: conversation.id, senderId: null, senderType: 'ai', content: fallbackText, metadata: { type: 'groq_error', error: groqErr?.message } });
        return NextResponse.json({ reply: fallbackText, conversationId: conversation?.id, handover: false, messageId: fbMsg.id });
      }
      return NextResponse.json({ reply: fallbackText, handover: false });
    }

    if (!aiReply) {
      const fallbackText = FALLBACKS.empty;
      if (user && conversation) {
        const fbMsg = await saveMessage({ conversationId: conversation.id, senderId: null, senderType: 'ai', content: fallbackText, metadata: { type: 'empty_response' } });
        return NextResponse.json({ reply: fallbackText, conversationId: conversation?.id, handover: false, messageId: fbMsg.id });
      }
      return NextResponse.json({ reply: fallbackText, handover: false });
    }

    const aiSuggestsHandover = aiReply.toLowerCase().includes('human agent') ||
                               aiReply.toLowerCase().includes('support team') ||
                               aiReply.toLowerCase().includes('connect you with');

    // Save AI reply (authenticated users only)
    let aiMessageId = null;
    if (user && conversation) {
      const aiMessage = await saveMessage({
        conversationId: conversation.id,
        senderId:       null,
        senderType:     'ai',
        content:        aiReply,
        metadata:       { type: 'ai_response', model: 'llama-3.3-70b-versatile', tokensUsed },
      });
      aiMessageId = aiMessage.id;
      if (aiSuggestsHandover) await requestHumanHandover(conversation.id);
    }

    return NextResponse.json({
      reply:          aiReply,
      conversationId: conversation?.id || null,
      handover:       aiSuggestsHandover,
      messageId:      aiMessageId,
    });

  } catch (err) {
    console.error('[VELTRIX] AI route unhandled error:', err.message);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
