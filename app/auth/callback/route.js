import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendSoreloEmail } from '@/lib/email/resendService';
import { welcomeTemplate } from '@/lib/email/templates';

/**
 * Supabase authentication callback handler.
 *
 * Handles:
 *   - Email confirmation (signup)
 *   - Password reset (recovery)
 *   - Magic link login
 *
 * Required Supabase Dashboard settings:
 *   Authentication → URL Configuration → Site URL = https://your-domain.com
 *   Authentication → URL Configuration → Redirect URLs:
 *     https://your-domain.com/auth/callback
 *     http://localhost:3000/auth/callback  (dev)
 */
export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const code  = searchParams.get('code');
  const type  = searchParams.get('type');   // 'recovery' | 'signup' | undefined
  const error = searchParams.get('error');
  const errorDescription = searchParams.get('error_description');

  // Handle error from Supabase (e.g. expired link)
  if (error) {
    const msg = errorDescription || error;
    console.error('[SORELO] Auth callback error from provider:', msg);
    return NextResponse.redirect(
      `${origin}/login?error=auth_provider_error&message=${encodeURIComponent(msg)}`
    );
  }

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=missing_code`);
  }

  const url  = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key  = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    console.error('[SORELO] Supabase credentials not configured.');
    return NextResponse.redirect(`${origin}/login?error=service_unavailable`);
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    console.error('[SORELO] Code exchange failed:', exchangeError.message);
    return NextResponse.redirect(
      `${origin}/login?error=auth_callback_failed&message=${encodeURIComponent(exchangeError.message)}`
    );
  }

  // Build redirect with session tokens in the URL fragment so the
  // browser-side Supabase client can pick them up and persist the session.
  const session = data?.session;

  if (!session) {
    return NextResponse.redirect(`${origin}/login?error=no_session`);
  }

  // Send welcome email after successful signup
  if (type === 'signup' && session.user?.email) {
    const name = [session.user.user_metadata?.first_name, session.user.user_metadata?.last_name].filter(Boolean).join(' ');
    try {
      await sendSoreloEmail({
        to: session.user.email,
        subject: 'Welcome to SORELO',
        html: welcomeTemplate({ name }),
        text: `Welcome to SORELO${name ? `, ${name}` : ''}. Your account is verified and active.`,
        category: 'welcome',
        relatedId: session.user.id,
      });
    } catch (emailError) {
      console.error('[SORELO] Welcome email failed:', emailError.message);
    }
  }

  // Determine destination
  let destination = `${origin}/dashboard`;

  if (type === 'recovery') {
    destination = `${origin}/reset-password`;
  } else if (type === 'signup') {
    // Email confirmed — go straight to dashboard
    destination = `${origin}/dashboard`;
  }

  // Redirect with session tokens in fragment so browser client picks them up
  const redirectUrl = new URL(destination);
  redirectUrl.hash = [
    `access_token=${session.access_token}`,
    `refresh_token=${session.refresh_token}`,
    `token_type=bearer`,
    `type=${type || 'login'}`,
  ].join('&');

  return NextResponse.redirect(redirectUrl.toString());
}
