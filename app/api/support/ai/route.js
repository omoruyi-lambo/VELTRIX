import { NextResponse } from 'next/server';
import Groq from 'groq-sdk';

/**
 * SORELO AI Support — Groq-powered server-side route.
 *
 * Architecture:
 *   1. Groq is the ONLY hard dependency. If it fails, an honest error is returned.
 *   2. Supabase (conversation saving) is OPTIONAL. Its failure never blocks AI responses.
 *   3. Rate limiting is IP/user based.
 *   4. GROQ_API_KEY is server-only. Never NEXT_PUBLIC_.
 *
 * Vercel env vars required:
 *   GROQ_API_KEY             (required — AI will not work without this)
 *   NEXT_PUBLIC_SUPABASE_URL (optional for this route — conversation saving only)
 *   SUPABASE_SERVICE_ROLE_KEY (optional for this route — conversation saving only)
 */

// ── Rate limiting ──────────────────────────────────────────────────────────
const rateLimitMap = new Map();
const RATE_LIMIT   = 20;
const RATE_WINDOW  = 60 * 1000;

function checkRateLimit(key) {
  const now    = Date.now();
  const record = rateLimitMap.get(key);
  if (!record || now > record.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + RATE_WINDOW });
    return true;
  }
  if (record.count >= RATE_LIMIT) return false;
  record.count += 1;
  return true;
}

// ── System prompt ──────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You are the SORELO Support Assistant — a professional, helpful AI assistant for SORELO, an international digital banking platform.

About SORELO:
SORELO provides multi-currency accounts (GBP, USD, EUR, CAD, CHF, NGN), internal transfers between SORELO accounts, international transfer simulation, savings accounts, an investment marketplace (coming soon), financial planning tools and 24/7 AI support.

YOUR ROLE:
- Answer questions about SORELO Services, accounts and features.
- Explain the customer dashboard: accounts, transfers, transactions, notifications, profile, security.
- Explain how transfers work: internal (SORELO-to-SORELO using account numbers like VLX-GBP-00000001) and international.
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

TONE:
- Always identify yourself as an AI assistant.
- Keep responses under 180 words unless detail is genuinely needed.
- Use plain, professional language.
- If you cannot safely answer, offer a human agent.

HANDOVER:
If the customer mentions fraud, unauthorised access, account compromise, complaints or explicitly asks for a human — recommend escalation immediately.`;

const HANDOVER_TRIGGERS = [
  'human', 'agent', 'real person', 'speak to someone', 'talk to someone',
  'complaint', 'fraud', 'stolen', 'unauthorised', 'unauthorized', 'suspicious',
  'emergency', 'escalate', 'manager', 'supervisor', 'account locked', 'hacked',
  'compromised',
];

function detectHandover(msg) {
  const lower = msg.toLowerCase();
  return HANDOVER_TRIGGERS.some(t => lower.includes(t));
}

// ── Optional Supabase helpers (never crash the main flow) ──────────────────
async function tryGetUser(token) {
  if (!token) return null;
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) return null;
    const { createClient } = await import('@supabase/supabase-js');
    const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: { user }, error } = await sb.auth.getUser(token);
    if (error || !user) return null;
    return user;
  } catch {
    return null;
  }
}

async function trySaveConversation(userId, message, aiReply, conversationId, handover = false) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key || !userId) return null;
    const { createClient } = await import('@supabase/supabase-js');
    const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

    // Get or create conversation
    let convId = conversationId;
    if (!convId) {
      const { data: existing } = await sb
        .from('support_conversations')
        .select('id')
        .eq('user_id', userId)
        .in('status', ['open', 'waiting', 'active'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (existing) {
        convId = existing.id;
      } else {
        const { data: newConv } = await sb
          .from('support_conversations')
          .insert({ user_id: userId, subject: 'AI Support Chat', status: 'open', channel: 'ai', ai_handled: true })
          .select('id')
          .single();
        convId = newConv?.id;
      }
    }

    if (!convId) return null;

    // Save customer message
    await sb.from('support_messages').insert({
      conversation_id: convId,
      sender_id:       userId,
      sender_type:     'customer',
      content:         message,
    });

    // Save AI reply
    const { data: aiMsg } = await sb.from('support_messages').insert({
      conversation_id: convId,
      sender_id:       null,
      sender_type:     'ai',
      content:         aiReply,
      metadata:        { type: 'ai_response', model: 'llama-3.3-70b-versatile' },
    }).select('id').single();

    // A handover detected by the AI must enter the same admin queue as an
    // explicit "request a human" action. Otherwise the customer sees a handover
    // message while the admin inbox still treats the conversation as AI-only.
    const conversationUpdate = {
      last_message_at: new Date().toISOString(),
      ...(handover ? {
        requires_human: true,
        status: 'waiting',
        ai_handled: false,
        channel: 'chat',
      } : {}),
    };

    await sb.from('support_conversations')
      .update(conversationUpdate)
      .eq('id', convId);

    return { conversationId: convId, messageId: aiMsg?.id };
  } catch (err) {
    // Never crash — Supabase issues are logged but don't break AI responses
    console.warn('[SORELO] Conversation save failed (non-fatal):', err.message);
    return null;
  }
}

// ── Main handler ───────────────────────────────────────────────────────────
export async function POST(request) {
  // ── Step 1: Check GROQ_API_KEY first — fail fast with a clear message ────
  const groqApiKey = process.env.GROQ_API_KEY;
  if (!groqApiKey) {
    console.error('[SORELO] GROQ_API_KEY is not set. Add it to Vercel Environment Variables and redeploy.');
    return NextResponse.json({
      reply:   'The AI assistant is not configured. Please email support@sorelo.com for help.',
      handover: false,
      error:   'AI_NOT_CONFIGURED',
    });
  }

  // ── Step 2: Parse and validate request body ───────────────────────────────
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { message, conversationId, history = [] } = body || {};

  if (!message || typeof message !== 'string' || !message.trim()) {
    return NextResponse.json({ error: 'message is required' }, { status: 400 });
  }
  if (message.length > 1000) {
    return NextResponse.json({ error: 'Message too long (max 1000 characters)' }, { status: 400 });
  }

  // ── Step 3: Rate limiting ─────────────────────────────────────────────────
  const authHeader = (request.headers.get('authorization') || '').replace('Bearer ', '').trim();
  const ip         = request.headers.get('x-forwarded-for')?.split(',')[0] || request.headers.get('x-real-ip') || 'unknown';
  const rateLimitKey = authHeader ? `token:${authHeader.slice(-16)}` : `ip:${ip}`;

  if (!checkRateLimit(rateLimitKey)) {
    return NextResponse.json({
      reply:   'You have sent too many messages. Please wait a moment before trying again.',
      handover: false,
    }, { status: 429 });
  }

  // ── Step 4: Identify user (non-blocking — never crashes) ─────────────────
  const user = await tryGetUser(authHeader);

  // ── Step 5: Handover detection ────────────────────────────────────────────
  if (detectHandover(message)) {
    const handoverReply = "I've added you to the queue for a human support agent. They'll be with you shortly — your conversation will be shared with them so you won't need to repeat yourself.";
    const saved = await trySaveConversation(user?.id, message, handoverReply, conversationId, true);
    return NextResponse.json({
      reply:          handoverReply,
      handover:       true,
      conversationId: saved?.conversationId || null,
      messageId:      saved?.messageId || null,
    });
  }

  // ── Step 6: Build messages for Groq ──────────────────────────────────────
  const groqMessages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...history
      .slice(-10)
      .filter(h => h?.content)
      .map(h => ({
        role:    h.senderType === 'customer' ? 'user' : 'assistant',
        content: String(h.content),
      })),
    { role: 'user', content: message.trim() },
  ];

  // ── Step 7: Call Groq — try models in order until one works ─────────────
  let aiReply    = '';
  let tokensUsed = 0;

  // Model priority list — confirmed available on this Groq account
  const MODELS = [
    'openai/gpt-oss-120b',
    'openai/gpt-oss-20b',
    'qwen/qwen3.8-27b',
    'allam-2-7b',
  ];

  let lastGroqError = null;

  for (const modelId of MODELS) {
    try {
      const groq = new Groq({ apiKey: groqApiKey });
      const completion = await groq.chat.completions.create({
        model:       modelId,
        messages:    groqMessages,
        max_tokens:  450,
        temperature: 0.4,
      });
      aiReply    = completion.choices?.[0]?.message?.content?.trim() || '';
      tokensUsed = completion.usage?.total_tokens || 0;
      console.log(`[SORELO] Groq OK — model: ${modelId}, tokens: ${tokensUsed}`);
      lastGroqError = null;
      break; // success — stop trying
    } catch (groqErr) {
      lastGroqError = groqErr;
      console.warn(`[SORELO] Groq model ${modelId} failed — status: ${groqErr?.status}, msg: ${groqErr?.message}`);
      // 404 = model not available on this tier — try next
      // 401 = bad key — no point retrying
      if (groqErr?.status === 401) break;
    }
  }

  if (lastGroqError) {
    const status = lastGroqError?.status;
    const errMsg = lastGroqError?.message || 'Unknown error';
    console.error(`[SORELO] All Groq models failed — last status: ${status}, message: ${errMsg}`);

    let reply = "I'm having trouble right now. Please try again in a moment or contact support@sorelo.com.";
    if (status === 401) {
      console.error('[SORELO] Groq 401 — GROQ_API_KEY value is invalid. Check the key in Vercel settings.');
      reply = 'The AI assistant has a configuration issue. Please contact support@sorelo.com.';
    } else if (status === 429) {
      reply = 'The AI assistant is busy. Please try again in a moment.';
    }

    return NextResponse.json({ reply, handover: false, groqStatus: status, groqError: errMsg });
  }

  if (!aiReply) {
    return NextResponse.json({
      reply:   "I couldn't generate a response. Please try rephrasing your question.",
      handover: false,
    });
  }

  // ── Step 8: Save conversation (non-blocking) ──────────────────────────────
  const saved = await trySaveConversation(user?.id, message.trim(), aiReply, conversationId);

  const aiSuggestsHandover =
    aiReply.toLowerCase().includes('human agent') ||
    aiReply.toLowerCase().includes('support agent') ||
    aiReply.toLowerCase().includes('connect you with');

  // ── Step 9: Return response ───────────────────────────────────────────────
  return NextResponse.json({
    reply:          aiReply,
    handover:       aiSuggestsHandover,
    conversationId: saved?.conversationId || null,
    messageId:      saved?.messageId      || null,
  });
}
