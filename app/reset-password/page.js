'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthLayout from '@/components/auth/AuthLayout';
import PasswordInput from '@/components/auth/PasswordInput';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password,        setPassword]        = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors,          setErrors]          = useState({});
  const [loading,         setLoading]         = useState(false);
  const [notification,    setNotification]    = useState(null);
  const [sessionReady,    setSessionReady]    = useState(false);

  // Supabase embeds the session in the URL fragment after a recovery link.
  // The browser client picks it up automatically via detectSessionInUrl.
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      if (data?.session) {
        setSessionReady(true);
      } else {
        // No session — the link may be expired or already used
        setNotification({
          type: 'error',
          message: 'This password reset link is invalid or has expired. Please request a new one.',
        });
      }
    });
  }, []);

  const validate = () => {
    const e = {};
    if (!password) {
      e.password = 'New password is required.';
    } else if (password.length < 8) {
      e.password = 'Password must be at least 8 characters.';
    }
    if (!confirmPassword) {
      e.confirmPassword = 'Please confirm your new password.';
    } else if (password !== confirmPassword) {
      e.confirmPassword = 'Passwords do not match.';
    }
    return e;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setNotification(null);

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setNotification({ type: 'error', message: 'Authentication service is not configured.' });
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        setNotification({ type: 'error', message: error.message });
        return;
      }

      setNotification({
        type: 'success',
        message: 'Your password has been updated successfully.',
      });

      // Sign out all other sessions and redirect to login after a moment
      await supabase.auth.signOut({ scope: 'others' });
      setTimeout(() => router.push('/login'), 2500);
    } catch {
      setNotification({ type: 'error', message: 'Something went wrong. Please try again.' });
    } finally {
      setLoading(false);
    }

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (token) {
        await fetch('/api/emails/security', {
          method: 'POST',
          headers: { 'Content-Type':'application/json', Authorization:`Bearer ${token}` },
          body: JSON.stringify({ event:'password_changed' }),
        });
      }
    } catch {
      // Password success must not be rolled back by notification failure.
    }
  };

  return (
    <AuthLayout
      title="Set new password"
      subtitle="Choose a strong password for your SORELO account."
    >
      {/* Notification */}
      {notification && (
        <div
          role="alert"
          className={`flex items-start gap-3 rounded-xl px-4 py-3.5 mb-6 text-sm border ${
            notification.type === 'success'
              ? 'bg-green-50 border-green-200 text-green-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <i className={`fa-solid mt-0.5 flex-shrink-0 ${
            notification.type === 'success'
              ? 'fa-circle-check text-green-500'
              : 'fa-circle-xmark text-red-500'
          }`} />
          <span>{notification.message}</span>
        </div>
      )}

      {!sessionReady && !notification ? (
        <div className="text-center py-8">
          <i className="fa-solid fa-spinner fa-spin text-[#2687B4] text-2xl mb-3" />
          <p className="text-sm text-[#52657A]">Verifying your reset link…</p>
        </div>
      ) : sessionReady ? (
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <PasswordInput
            id="password"
            label="New password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); setErrors((er) => ({ ...er, password: undefined })); }}
            error={errors.password}
            required
            autoComplete="new-password"
            showStrength
            showRules
          />
          <PasswordInput
            id="confirmPassword"
            label="Confirm new password"
            value={confirmPassword}
            onChange={(e) => { setConfirmPassword(e.target.value); setErrors((er) => ({ ...er, confirmPassword: undefined })); }}
            error={errors.confirmPassword}
            required
            autoComplete="new-password"
            placeholder="Re-enter new password"
          />

          {/* Security note */}
          <div className="bg-[#F0F3F8] rounded-xl p-4 text-xs text-[#52657A] space-y-1.5">
            <p className="font-semibold text-[#071D36]">Password security tips</p>
            <p>Use a unique password you do not use on any other website.</p>
            <p>SORELO will never ask for your password via email or phone.</p>
          </div>

          <button
            type="submit"
            disabled={loading || !!notification?.type === 'success'}
            className="w-full flex items-center justify-center gap-2 bg-[#071D36] hover:bg-[#102B48] disabled:opacity-55 disabled:cursor-not-allowed text-white font-semibold py-3.5 rounded-xl transition-colors text-sm"
          >
            {loading ? (
              <><i className="fa-solid fa-spinner fa-spin" /> Updating password…</>
            ) : (
              <><i className="fa-solid fa-lock" /> Set New Password</>
            )}
          </button>
        </form>
      ) : (
        <div className="text-center space-y-4">
          <Link
            href="/forgot-password"
            className="inline-flex items-center gap-2 bg-[#071D36] hover:bg-[#102B48] text-white font-semibold px-6 py-3 rounded-xl text-sm transition-colors"
          >
            <i className="fa-solid fa-rotate-right text-xs" />
            Request a new reset link
          </Link>
          <div>
            <Link href="/login" className="text-sm text-[#52657A] hover:text-[#071D36] transition-colors flex items-center justify-center gap-1.5">
              <i className="fa-solid fa-arrow-left text-xs" /> Back to Sign In
            </Link>
          </div>
        </div>
      )}

      {notification?.type !== 'success' && (
        <div className="mt-6 text-center">
          <Link href="/login" className="inline-flex items-center gap-1.5 text-sm text-[#52657A] hover:text-[#071D36] transition-colors">
            <i className="fa-solid fa-arrow-left text-xs" /> Back to Sign In
          </Link>
        </div>
      )}
    </AuthLayout>
  );
}
