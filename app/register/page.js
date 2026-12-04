'use client';

import { useState } from 'react';
import Link from 'next/link';
import AuthLayout from '@/components/auth/AuthLayout';
import FormInput from '@/components/auth/FormInput';
import PasswordInput from '@/components/auth/PasswordInput';
import CountrySelect from '@/components/auth/CountrySelect';
import PhoneInput from '@/components/auth/PhoneInput';
import { getSupabaseBrowserClient } from '@/lib/supabase/browserClient';

const INITIAL = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  countryCode: '',
  password: '',
  confirmPassword: '',
  terms: false,
};

function validate(fields) {
  const errors = {};
  if (!fields.firstName.trim()) errors.firstName = 'First name is required.';
  if (!fields.lastName.trim()) errors.lastName = 'Last name is required.';
  if (!fields.email.trim()) {
    errors.email = 'Email address is required.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (!fields.phone.trim()) errors.phone = 'Phone number is required.';
  if (!fields.countryCode) errors.countryCode = 'Please select your country of residence.';
  if (!fields.password) {
    errors.password = 'Password is required.';
  } else if (fields.password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  }
  if (!fields.confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.';
  } else if (fields.password !== fields.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }
  if (!fields.terms) errors.terms = 'You must accept the Terms and Privacy Policy to continue.';
  return errors;
}

export default function RegisterPage() {
  const [fields, setFields] = useState(INITIAL);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState(null);
  const [success, setSuccess] = useState(false);

  const set = (key) => (e) => {
    const val = e && e.target
      ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value)
      : e;
    setFields((f) => ({ ...f, [key]: val }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const handleCountryChange = (country) => {
    setFields((f) => ({ ...f, countryCode: country.code }));
    if (errors.countryCode) setErrors((er) => ({ ...er, countryCode: undefined }));
  };

  const handlePhoneChange = (val) => {
    setFields((f) => ({ ...f, phone: val }));
    if (errors.phone) setErrors((er) => ({ ...er, phone: undefined }));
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
      const { error } = await supabase.auth.signUp({
        email: fields.email.trim().toLowerCase(),
        password: fields.password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            first_name: fields.firstName.trim(),
            last_name: fields.lastName.trim(),
            phone: fields.phone.trim(),
            country_code: fields.countryCode,
          },
        },
      });
      if (error) {
        if (error.message.toLowerCase().includes('already registered')) {
          setNotification({
            type: 'error',
            message: 'An account with this email already exists.',
            action: { label: 'Sign in instead', href: '/login' },
          });
        } else {
          setNotification({ type: 'error', message: error.message });
        }
        return;
      }
      setSuccess(true);
    } catch {
      setNotification({ type: 'error', message: 'Something went wrong. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  /* ── SUCCESS STATE ─────────────────────────────────────── */
  if (success) {
    return (
      <AuthLayout title="Check your inbox" subtitle="One last step — verify your email address.">
        <div className="text-center space-y-5">
          {/* Icon */}
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-[#DCECF7] border-2 border-[#2687B4]/25 mx-auto">
            <i className="fa-solid fa-envelope text-[#2687B4] text-4xl" />
          </div>

          <div>
            <p className="font-semibold text-[#071D36] text-lg mb-1">Almost there!</p>
            <p className="text-[#52657A] text-sm leading-relaxed">
              We sent a verification link to{' '}
              <span className="font-semibold text-[#071D36]">{fields.email}</span>.
              Click the link in the email to activate your account.
            </p>
          </div>

          {/* Steps */}
          <div className="bg-[#F0F3F8] rounded-xl p-4 text-left space-y-2.5">
            {[
              'Open the email from VELTRIX in your inbox.',
              'Click the "Confirm email address" button.',
              "If you don't see it, check your spam folder.",
            ].map((step, i) => (
              <div key={i} className="flex items-start gap-3 text-sm text-[#52657A]">
                <span className="w-5 h-5 rounded-full bg-[#DCECF7] text-[#2687B4] text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">
                  {i + 1}
                </span>
                {step}
              </div>
            ))}
          </div>

          <Link
            href="/verify-email"
            className="flex items-center justify-center gap-2 w-full bg-[#071D36] hover:bg-[#102B48] text-white font-semibold py-3.5 rounded-xl transition-colors text-sm"
          >
            Go to verification page
            <i className="fa-solid fa-arrow-right text-xs" />
          </Link>

          <Link href="/login" className="block text-sm text-[#52657A] hover:text-[#10233D] transition-colors">
            Already verified? Sign in
          </Link>
        </div>
      </AuthLayout>
    );
  }

  /* ── REGISTRATION FORM ─────────────────────────────────── */
  return (
    <AuthLayout
      title="Open your account"
      subtitle="Join VELTRIX — it only takes a few minutes."
      maxWidth="max-w-[540px]"
    >
      {/* Error banner */}
      {notification && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl px-4 py-3.5 mb-6 text-sm border bg-red-50 border-red-200 text-red-700"
        >
          <i className="fa-solid fa-circle-xmark text-red-500 mt-0.5 flex-shrink-0" />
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

        {/* Step label */}
        <div className="flex items-center gap-2 pb-1">
          <span className="w-6 h-6 rounded-full bg-[#DCECF7] text-[#2687B4] text-xs font-bold flex items-center justify-center">1</span>
          <span className="text-xs font-semibold text-[#52657A] uppercase tracking-wider">Personal details</span>
          <div className="flex-1 h-px bg-[#edf0f5]" />
        </div>

        {/* Name row */}
        <div className="grid grid-cols-2 gap-4">
          <FormInput
            id="firstName"
            label="First name"
            placeholder="Jane"
            value={fields.firstName}
            onChange={set('firstName')}
            error={errors.firstName}
            required
            autoComplete="given-name"
            icon="fa-solid fa-user"
          />
          <FormInput
            id="lastName"
            label="Last name"
            placeholder="Smith"
            value={fields.lastName}
            onChange={set('lastName')}
            error={errors.lastName}
            required
            autoComplete="family-name"
          />
        </div>

        <FormInput
          id="email"
          label="Email address"
          type="email"
          placeholder="jane@example.com"
          value={fields.email}
          onChange={set('email')}
          error={errors.email}
          required
          autoComplete="email"
          icon="fa-solid fa-envelope"
          inputMode="email"
        />

        <PhoneInput
          id="phone"
          label="Phone number"
          value={fields.phone}
          onChange={handlePhoneChange}
          error={errors.phone}
          required
        />

        <CountrySelect
          id="country"
          label="Country of residence"
          value={fields.countryCode}
          onChange={handleCountryChange}
          error={errors.countryCode}
          required
        />

        {/* Step 2 */}
        <div className="flex items-center gap-2 pt-2 pb-1">
          <span className="w-6 h-6 rounded-full bg-[#DCECF7] text-[#2687B4] text-xs font-bold flex items-center justify-center">2</span>
          <span className="text-xs font-semibold text-[#52657A] uppercase tracking-wider">Create a password</span>
          <div className="flex-1 h-px bg-[#edf0f5]" />
        </div>

        <PasswordInput
          id="password"
          label="Password"
          value={fields.password}
          onChange={set('password')}
          error={errors.password}
          required
          autoComplete="new-password"
          showStrength
          showRules
        />

        <PasswordInput
          id="confirmPassword"
          label="Confirm password"
          value={fields.confirmPassword}
          onChange={set('confirmPassword')}
          error={errors.confirmPassword}
          required
          autoComplete="new-password"
          placeholder="Re-enter password"
        />

        {/* Terms */}
        <div className="flex flex-col gap-1.5 pt-1">
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={fields.terms}
              onChange={set('terms')}
              className="mt-0.5 w-4 h-4 rounded border-[#dce3ec] accent-[#2687B4] flex-shrink-0 cursor-pointer"
            />
            <span className="text-sm text-[#52657A] leading-relaxed">
              I agree to the{' '}
              <Link href="/terms" className="text-[#2687B4] hover:underline font-semibold">Terms of Service</Link>
              {' '}and{' '}
              <Link href="/privacy" className="text-[#2687B4] hover:underline font-semibold">Privacy Policy</Link>.
            </span>
          </label>
          {errors.terms && (
            <p role="alert" className="text-xs text-red-500 flex items-center gap-1 ml-7">
              <i className="fa-solid fa-circle-exclamation text-[10px]" />
              {errors.terms}
            </p>
          )}
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center gap-2.5 bg-[#071D36] hover:bg-[#0d2440] active:bg-[#102B48] disabled:opacity-55 disabled:cursor-not-allowed text-white font-semibold py-3.5 rounded-xl transition-colors text-sm shadow-sm"
        >
          {loading ? (
            <>
              <i className="fa-solid fa-spinner fa-spin" />
              Creating account…
            </>
          ) : (
            <>
              Create Account
              <i className="fa-solid fa-arrow-right text-xs" />
            </>
          )}
        </button>
      </form>

      {/* Divider */}
      <div className="flex items-center gap-4 my-6">
        <div className="flex-1 h-px bg-[#edf0f5]" />
        <span className="text-xs text-[#b0bac6] font-medium">Already have an account?</span>
        <div className="flex-1 h-px bg-[#edf0f5]" />
      </div>

      <Link
        href="/login"
        className="flex items-center justify-center gap-2 w-full border-2 border-[#e4e9f0] hover:border-[#2687B4] text-[#071D36] hover:text-[#2687B4] font-semibold py-3.5 rounded-xl transition-all text-sm"
      >
        <i className="fa-solid fa-arrow-right-to-bracket" />
        Sign in to existing account
      </Link>

      {/* Security note */}
      <div className="flex items-center justify-center gap-2 mt-6 pt-5 border-t border-[#f0f3f8] text-xs text-[#b0bac6]">
        <i className="fa-solid fa-lock text-[10px]" />
        <span>Your data is encrypted and never shared without your consent.</span>
      </div>
    </AuthLayout>
  );
}
