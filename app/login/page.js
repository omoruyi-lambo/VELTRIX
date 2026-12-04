'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AuthLayout from '@/components/auth/AuthLayout';
import FormInput from '@/components/auth/FormInput';
import PasswordInput from '@/components/auth/PasswordInput';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

const INITIAL = { email: '', password: '', remember: false };

function validate(fields) {
  const errors = {};
  if (!fields.email.trim()) {
    errors.email = 'Email address is required.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (!fields.password) errors.password = 'Password is required.';
  return errors;
}

export default function LoginPage() {
  const router = useRouter();
  const [fields, setFields] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState(null);

  const set = (key) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setFields((f) => ({ ...f, [key]: val }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
    if (notification) setNotification(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setNotification(null);
    const validationErrors = validate(fields);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setNotification({ type: 'error', message: 'Authentication service is not configured. Please contact support.' });
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: fields.email.trim().toLowerCase(),
        password: fields.password,
      });
      if (error) {
        if (error.message.toLowerCase().includes('email not confirmed')) {
          setNotification({
            type: 'warn',
            message: 'Your email has not been verified yet.',
            action: { label: 'Resend verification', href: '/verify-email' },
          });
        } else {
          setNotification({ type: 'error', message: 'The email or password you entered is incorrect.' });
        }
        return;
      }
      router.push('/dashboard');
    } catch {
      setNotification({ type: 'error', message: 'Something went wrong. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your VELTRIX account to continue.">

      {/* Notification banner */}
      {notification && (
        <div
          role="alert"
          className={`flex items-start gap-3 rounded-xl px-4 py-3.5 mb-6 text-sm border ${
            notification.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          <i className={`fa-solid mt-0.5 flex-shrink-0 text-sm ${
            notification.type === 'error' ? 'fa-circle-xmark text-red-500' : 'fa-triangle-exclamation text-amber-500'
          }`} />
          <span className="flex-1 leading-relaxed">
            {notification.message}
            {notification.action && (
              <>
                {' '}
                <Link href={notification.action.href} className="font-semibold underline underline-offset-2">
                  {notification.action.label}
                </Link>
              </>
            )}
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormInput
          id="email"
          label="Email address"
          type="email"
          placeholder="you@example.com"
          value={fields.email}
          onChange={set('email')}
          error={errors.email}
          required
          autoComplete="email"
          icon="fa-solid fa-envelope"
          inputMode="email"
        />

        {/* Password with inline forgot link */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="text-sm font-medium text-[#10233D]">
              Password <span className="text-[#2687B4]">*</span>
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-[#2687B4] hover:text-[#1a6a9a] transition-colors"
            >
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="password"
            label=""
            value={fields.password}
            onChange={set('password')}
            error={errors.password}
            required
            autoComplete="current-password"
          />
        </div>

        {/* Remember me */}
        <label className="flex items-center gap-3 cursor-pointer select-none group">
          <div className="relative flex-shrink-0">
            <input
              type="checkbox"
              checked={fields.remember}
              onChange={set('remember')}
              className="peer w-4 h-4 rounded border-[#dce3ec] accent-[#2687B4] cursor-pointer"
            />
          </div>
          <span className="text-sm text-[#52657A] group-hover:text-[#10233D] transition-colors">
            Keep me signed in on this device
          </span>
        </label>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center gap-2.5 bg-[#071D36] hover:bg-[#0d2440] active:bg-[#102B48] disabled:opacity-55 disabled:cursor-not-allowed text-white font-semibold py-3.5 rounded-xl transition-colors text-sm shadow-sm mt-1"
        >
          {loading ? (
            <>
              <i className="fa-solid fa-spinner fa-spin" />
              Signing in…
            </>
          ) : (
            <>
              Sign In
              <i className="fa-solid fa-arrow-right text-xs" />
            </>
          )}
        </button>
      </form>

      {/* Divider */}
      <div className="flex items-center gap-4 my-6">
        <div className="flex-1 h-px bg-[#edf0f5]" />
        <span className="text-xs text-[#b0bac6] font-medium">Don&apos;t have an account?</span>
        <div className="flex-1 h-px bg-[#edf0f5]" />
      </div>

      <Link
        href="/register"
        className="flex items-center justify-center gap-2 w-full border-2 border-[#e4e9f0] hover:border-[#2687B4] text-[#071D36] hover:text-[#2687B4] font-semibold py-3.5 rounded-xl transition-all text-sm"
      >
        <i className="fa-solid fa-user-plus text-sm" />
        Create a free account
      </Link>

      {/* Trust row */}
      <div className="flex items-center justify-center gap-5 mt-7 pt-6 border-t border-[#f0f3f8]">
        {[
          { icon: 'fa-solid fa-lock', label: '256-bit SSL' },
          { icon: 'fa-solid fa-shield-halved', label: 'Secure login' },
          { icon: 'fa-solid fa-eye-slash', label: 'Private' },
        ].map((t) => (
          <div key={t.label} className="flex items-center gap-1.5 text-[#b0bac6] text-xs">
            <i className={`${t.icon} text-[10px]`} />
            {t.label}
          </div>
        ))}
      </div>
    </AuthLayout>
  );
}
