'use client';

import { useState } from 'react';
import Link from 'next/link';
import AuthLayout from '@/components/auth/AuthLayout';
import FormInput from '@/components/auth/FormInput';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setEmailError('');
    setErrorMsg('');
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) { setEmailError('Email address is required.'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) { setEmailError('Enter a valid email address.'); return; }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setErrorMsg('Authentication service is not configured.'); return; }

    setLoading(true);
    try {
      // Always show success regardless — prevents email enumeration
      await supabase.auth.resetPasswordForEmail(trimmed, {
        redirectTo: `${window.location.origin}/auth/callback?type=recovery`,
      });
    } catch {
      // Intentionally swallow — still show success
    } finally {
      setLoading(false);
      setSubmitted(true);
    }
  };

  /* ── SUCCESS VIEW ──────────────────────────────────────── */
  if (submitted) {
    return (
      <AuthLayout title="Check your email" subtitle="A password reset link has been sent if that account exists.">
        <div className="text-center space-y-6">
          {/* Animated-feel icon */}
          <div className="relative inline-flex items-center justify-center w-20 h-20 mx-auto">
            <div className="absolute inset-0 rounded-full bg-[#DCECF7] opacity-60" />
            <div className="relative w-16 h-16 rounded-full bg-[#DCECF7] border-2 border-[#2687B4]/30 flex items-center justify-center">
              <i className="fa-solid fa-envelope-circle-check text-[#2687B4] text-3xl" />
            </div>
          </div>

          <div>
            <p className="text-[#071D36] font-semibold text-lg mb-1.5">Reset link sent</p>
            <p className="text-[#52657A] text-sm leading-relaxed max-w-sm mx-auto">
              If <span className="font-semibold text-[#071D36]">{email}</span> is registered with VELTRIX,
              you will receive a password reset link within a few minutes.
            </p>
          </div>

          {/* Instructions card */}
          <div className="bg-[#F0F3F8] rounded-xl p-4 text-left space-y-2.5 text-sm text-[#52657A]">
            {[
              { icon: 'fa-solid fa-inbox', text: 'Check your inbox (and spam folder).' },
              { icon: 'fa-solid fa-clock', text: 'The link expires in 60 minutes.' },
              { icon: 'fa-solid fa-shield-halved', text: 'Never share your reset link with anyone.' },
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-3">
                <i className={`${item.icon} text-[#2687B4] text-xs mt-1 flex-shrink-0`} />
                {item.text}
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-3">
            <Link
              href="/login"
              className="flex items-center justify-center gap-2 w-full bg-[#071D36] hover:bg-[#102B48] text-white font-semibold py-3.5 rounded-xl transition-colors text-sm"
            >
              <i className="fa-solid fa-arrow-right-to-bracket" />
              Back to Sign In
            </Link>
            <button
              onClick={() => { setSubmitted(false); setEmail(''); }}
              className="flex items-center justify-center gap-2 w-full border-2 border-[#e4e9f0] hover:border-[#2687B4] text-[#52657A] hover:text-[#2687B4] font-medium py-3.5 rounded-xl transition-all text-sm"
            >
              <i className="fa-solid fa-rotate-left text-xs" />
              Try a different email
            </button>
          </div>
        </div>
      </AuthLayout>
    );
  }

  /* ── REQUEST FORM ──────────────────────────────────────── */
  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your email and we'll send you a secure reset link."
    >
      {errorMsg && (
        <div role="alert" className="flex items-start gap-3 rounded-xl px-4 py-3.5 mb-6 text-sm bg-red-50 border border-red-200 text-red-700">
          <i className="fa-solid fa-circle-xmark text-red-500 mt-0.5 flex-shrink-0" />
          {errorMsg}
        </div>
      )}

      {/* Illustration */}
      <div className="flex items-center justify-center mb-6">
        <div className="w-16 h-16 rounded-2xl bg-[#F0F3F8] border border-[#e4e9f0] flex items-center justify-center">
          <i className="fa-solid fa-key text-[#2687B4] text-2xl" />
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormInput
          id="reset-email"
          label="Email address"
          type="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => { setEmail(e.target.value); setEmailError(''); }}
          error={emailError}
          required
          autoComplete="email"
          icon="fa-solid fa-envelope"
          inputMode="email"
          helper="We'll never reveal whether this email is registered."
        />

        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center gap-2.5 bg-[#071D36] hover:bg-[#0d2440] disabled:opacity-55 disabled:cursor-not-allowed text-white font-semibold py-3.5 rounded-xl transition-colors text-sm shadow-sm"
        >
          {loading ? (
            <>
              <i className="fa-solid fa-spinner fa-spin" />
              Sending reset link…
            </>
          ) : (
            <>
              Send Reset Link
              <i className="fa-solid fa-paper-plane text-xs" />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 flex items-center justify-center">
        <Link
          href="/login"
          className="inline-flex items-center gap-2 text-sm text-[#52657A] hover:text-[#071D36] transition-colors font-medium"
        >
          <i className="fa-solid fa-arrow-left text-xs" />
          Back to Sign In
        </Link>
      </div>
    </AuthLayout>
  );
}
