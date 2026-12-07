import { NextResponse } from 'next/server';

/**
 * GET /api/support/ai-status
 * Diagnostic endpoint — reports configuration status without exposing secrets.
 * Visit this URL in production to confirm environment variables are set.
 *
 * Returns:
 *   { groqKeySet, supabaseUrlSet, serviceKeySet, model, sdkVersion }
 */
export async function GET() {
  const groqKey    = process.env.GROQ_API_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  const sdkVersion = '1.6.0'; // groq-sdk installed version

  const status = {
    groqKeySet:        Boolean(groqKey),
    groqKeyLength:     groqKey ? groqKey.length : 0,
    groqKeyPrefix:     groqKey ? groqKey.slice(0, 7) + '…' : null,
    supabaseUrlSet:    Boolean(supabaseUrl),
    serviceKeySet:     Boolean(serviceKey),
    model:             'llama-3.3-70b-versatile',
    sdkVersion,
    endpoint:          '/api/support/ai',
    method:            'POST',
    bodyShape:         '{ message: string, history?: array, conversationId?: string }',
    timestamp:         new Date().toISOString(),
  };

  if (!groqKey) {
    return NextResponse.json({
      ...status,
      configOk: false,
      issue: 'GROQ_API_KEY is not set. Add it to Vercel → Project → Settings → Environment Variables, then redeploy.',
    });
  }

  return NextResponse.json({ ...status, configOk: true });
}
