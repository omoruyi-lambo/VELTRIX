'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import AuthLayout from '@/components/auth/AuthLayout';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

const COOLDOWN = 60;

export default function VerifyEmailPage() {
  const [userEmail, setUserEmail] = useState('');
  const [verified, setVerified] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [resendError, setResendError] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const user = data?.session?.user;
      if (user) {
        setUserEmail(user.email || '');
        if (user.email_confirmed_at) setVerified(true);
      }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'USER_UPDATED' && session?.user?.email_confirmed_at) setVerified(true);
    });
    return () => listener?.subscription?.unsubscribe();
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const handleResend = useCallback(async () => {
    setResendError('');
    setResendSuccess(false);
    if (!userEmail) { setResendError('No email found. Please register again.'); return; }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setResendError('Authentication service is not configured.'); return; }
    setResendLoading(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: userEmail,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) { setResendError(error.message); return; }
      setResendSuccess(true);
      setCooldown(COOLDOWN);
    } catch {
      setResendError('Something went wrong. Please try again.');
    } finally {
      setResendLoading(false);
    }
  }, [userEmail]);

  /* ── VERIFIED STATE ──────────────────────────────────── */
  if (verified) {
    return (
      <AuthLayout title="Email verified!" subtitle="Your account is now fully activated.">
        <div className="text-center space-y-6">
          <div className="relative inline-flex items-center justify-center w-24 h-24 mx-auto">
            <div className="absolute inset-0 rounded-full bg-green-100" />
            <div className="relative w-20 h-20 rounded-full bg-green-50 border-2 border-green-300 flex items-center justify-center">
              <i className="fa-solid fa-circle-check text-green-500 text-4xl" />
            </div>
          </div>

          <div>
            <p className="font-bold text-[#071D36] text-xl mb-2">You&apos;re all set!</p>
            <p className="text-[#52657A] text-sm leading-relaxed">
              Your VELTRIX account is active and ready to use.
            </p>
          </div>

          {/* Features unlocked */}
          <div className="bg-[#F0F3F8] rounded-xl p-4 text-left">
            <p className="text-xs font-semibold text-[#52657A] uppercase tracking-wider mb-3">
              What you can do now
            </p>
            <ul className="space-y-2.5">
              {[
                { icon: 'fa-solid fa-wallet', text: 'Open multi-currency accounts' },
                { icon: 'fa-solid fa-chart-line', text: 'Start investing in shares' },
                { icon: 'fa-solid fa-arrow-right-arrow-left', text: 'Make instant global transfers' },
              ].map((f) => (
                <li key={f.text} className="flex items-center gap-3 text-sm text-[#52657A]">
                  <div className="w-7 h-7 rounded-lg bg-[#DCECF7] flex items-center justify-center flex-shrink-0">
                    <i className={`${f.icon} text-[#2687B4] text-xs`} />
                  </div>
                  {f.text}
                </li>
              ))}
            </ul>
          </div>

          <Link
            href="/login"
            className="flex items-center justify-center gap-2 w-full bg-[#071D36] hover:bg-[#102B48] text-white font-semibold py-3.5 rounded-xl transition-colors text-sm"
          >
            Continue to Sign In
            <i className="fa-solid fa-arrow-right text-xs" />
          </Link>
        </div>
      </AuthLayout>
    );
  }

  /* ── PENDING STATE ──────────────────────────────────── */
  return (
    <AuthLayout
      title="Verify your email"
      subtitle="We've sent a confirmation link to your inbox."
    >
      <div className="space-y-6">
        {/* Email icon + address */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-[#DCECF7] border-2 border-[#2687B4]/25 mx-auto mb-3">
            <i className="fa-solid fa-envelope text-[#2687B4] text-4xl" />
          </div>
          {userEmail ? (
            <p className="text-sm text-[#52657A]">
              Sent to:{' '}
              <span className="font-semibold text-[#071D36] break-all">{userEmail}</span>
            </p>
          ) : (
            <p className="text-sm text-[#52657A]">Check your email inbox.</p>
          )}
        </div>

        {/* Steps */}
        <div className="bg-[#F0F3F8] rounded-xl p-4 space-y-3">
          <p className="text-xs font-semibold text-[#52657A] uppercase tracking-wider">What to do:</p>
          {[
            'Open the email from VELTRIX.',
            'Click the "Confirm email address" button.',
            "If you don't see it, check your spam folder.",
            'The link expires in 24 hours.',
          ].map((step, i) => (
            <div key={i} className="flex items-start gap-3 text-sm text-[#52657A]">
              <span className="w-5 h-5 rounded-full bg-white border border-[#DCECF7] text-[#2687B4] text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                {i + 1}
              </span>
              {step}
            </div>
          ))}
        </div>

        {/* Resend feedback */}
        {resendSuccess && (
          <div role="status" className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
            <i className="fa-solid fa-circle-check text-green-500 flex-shrink-0" />
            Verification email resent successfully.
          </div>
        )}
        {resendError && (
          <div role="alert" className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
            <i className="fa-solid fa-circle-xmark text-red-500 flex-shrink-0" />
            {resendError}
          </div>
        )}

        {/* Resend CTA */}
        <button
          onClick={handleResend}
          disabled={resendLoading || cooldown > 0}
          className="w-full flex items-center justify-center gap-2 border-2 border-[#e4e9f0] hover:border-[#2687B4] hover:text-[#2687B4] disabled:opacity-50 disabled:cursor-not-allowed text-[#52657A] font-semibold py-3.5 rounded-xl transition-all text-sm"
        >
          {resendLoading ? (
            <>
              <i className="fa-solid fa-spinner fa-spin" />
              Sending…
            </>
          ) : cooldown > 0 ? (
            <>
              <i className="fa-solid fa-clock" />
              Resend available in {cooldown}s
            </>
          ) : (
            <>
              <i className="fa-solid fa-rotate-right" />
              Resend verification email
            </>
          )}
        </button>

        {/* Cooldown progress bar */}
        {cooldown > 0 && (
          <div className="h-1 bg-[#edf0f5] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#2687B4] rounded-full transition-all duration-1000"
              style={{ width: `${(cooldown / COOLDOWN) * 100}%` }}
            />
          </div>
        )}

        {/* Links */}
        <div className="flex flex-col gap-2.5 pt-1 text-center">
          <Link href="/register" className="text-sm text-[#52657A] hover:text-[#071D36] transition-colors">
            Wrong email?{' '}
            <span className="font-semibold text-[#2687B4] hover:underline">Register again</span>
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-1.5 text-sm text-[#52657A] hover:text-[#071D36] transition-colors"
          >
            <i className="fa-solid fa-arrow-left text-[10px]" />
            Back to Sign In
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
